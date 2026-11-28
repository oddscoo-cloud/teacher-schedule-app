#!/usr/bin/env bash
# Uses a fresh database in the disposable Compose project.
set -euo pipefail
database="verify_$(date +%s)_$RANDOM"
pg() {
  docker compose exec -T db psql -X -v ON_ERROR_STOP=1 -U teacher_schedule "$@"
}
pg -d postgres -c "CREATE DATABASE $database"
migrate() {
  docker compose run --rm --no-deps \
    -e "ConnectionStrings__DefaultConnection=Host=db;Database=$database;Username=teacher_schedule" \
    backend --migrate-only
}
migrate
pg -d "$database" <<'SQL'
INSERT INTO "Schools" ("Name","CreatedAt") VALUES ('Migration fixture',CURRENT_TIMESTAMP);
SQL
migrate
pg -d "$database" <<'SQL'
DO $$
BEGIN
  IF (SELECT count(*) FROM "Schools" WHERE "Name"='Migration fixture') <> 1
    OR NOT EXISTS (SELECT FROM "__EFMigrationsHistory" WHERE "MigrationId" LIKE '%_InitialPostgres')
    OR to_regclass('"LessonEvents"') IS NULL THEN
    RAISE EXCEPTION 'Migration verification failed';
  END IF;
END $$;
SQL
