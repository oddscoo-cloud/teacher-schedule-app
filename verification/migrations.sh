#!/usr/bin/env bash
# Run from the repository root in a disposable Compose project.
set -eu -o pipefail
suffix=$(date +%s)_$RANDOM
clean="MvpClean_$suffix"
existing="MvpUpgrade_$suffix"
sql() {
  docker compose exec -T db sh -c 'export SQLCMDPASSWORD="$MSSQL_SA_PASSWORD"; exec /opt/mssql-tools18/bin/sqlcmd -S localhost -U sa -C -I -b "$@"' sqlcmd "$@"
}
script=backend/Migrations/AddLessonSystem.idempotent.sql
sql -Q "CREATE DATABASE [$clean]"
sql -Q "CREATE DATABASE [$existing]"
sql -d "$clean" < "$script"
# Apply the actual first seven migrations, then populate the previous schema.
python3 - "$script" <<'PY' | sql -d "$existing"
import pathlib, sys
sql = pathlib.Path(sys.argv[1]).read_text()
marker = sql.index("20261118160954_AddStudentManagement")
print(sql[:sql.rindex("BEGIN TRANSACTION;", 0, marker)])
PY
sql -d "$existing" <<'SQL'
INSERT INTO Schools(Name, CreatedAt) VALUES ('Upgrade fixture', SYSUTCDATETIME());
INSERT INTO UserEntities(Email,PasswordHash,Role,Status,CreatedAt) VALUES ('fixture@example.test','fixture',2,1,SYSUTCDATETIME());
INSERT INTO StudentEntities(UserId,SchoolId,FirstName,LastName,Status,CreatedAt)
SELECT u.Id,s.Id,'Test','Student',1,SYSUTCDATETIME() FROM UserEntities u CROSS JOIN Schools s;
UPDATE Users SET Login='custom-legacy-user' WHERE Id=2;
INSERT INTO Lessons([Day],[Start],[End],LessonName,TeacherId) VALUES ('Monday','12:00','13:00','Keep legacy lesson',2);
SQL
sql -d "$existing" < "$script"
sql -d "$existing" < "$script"
for db in "$existing" "$clean"; do
  sql -d "$db" -Q "IF (SELECT COUNT(*) FROM __EFMigrationsHistory) <> 12 OR OBJECT_ID('LessonEvents') IS NULL THROW 51000, 'Missing migrations', 1;"
done
sql -d "$existing" <<'SQL'
IF NOT EXISTS (SELECT 1 FROM StudentEntities st JOIN UserEntities u ON u.Id=st.UserId JOIN Schools s ON s.Id=st.SchoolId WHERE st.Email=u.Email AND st.Email='fixture@example.test' AND s.Name='Upgrade fixture') THROW 51000, 'Lost student relationship or email backfill', 1;
IF NOT EXISTS (SELECT 1 FROM Users WHERE Id=2 AND Login='custom-legacy-user') THROW 51000, 'Lost changed legacy account', 1;
IF NOT EXISTS (SELECT 1 FROM Lessons l JOIN Teachers t ON t.Id=l.TeacherId WHERE l.LessonName='Keep legacy lesson') THROW 51000, 'Lost legacy lesson', 1;
SQL
