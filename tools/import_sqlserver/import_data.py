"""Copy a stopped application's SQL Server database into an empty PostgreSQL schema."""
import datetime as dt
from graphlib import TopologicalSorter
import os

import psycopg
from psycopg import sql
import pytds


def convert(value, target_type):
    if value is None:
        return None
    if target_type == "interval" and isinstance(value, dt.time):
        return dt.timedelta(hours=value.hour, minutes=value.minute, seconds=value.second,
                            microseconds=value.microsecond)
    if target_type == "date" and isinstance(value, dt.datetime):
        return value.date()
    if target_type == "timestamptz" and value.tzinfo is None:
        return value.replace(tzinfo=dt.timezone.utc)
    return value


def transfer(source, target):
    source.execute("SELECT MigrationId FROM dbo.__EFMigrationsHistory ORDER BY MigrationId DESC")
    if source.fetchone()[0] != "20261121085749_AddLessonSystem":
        raise ValueError("Expected the final SQL Server schema (AddLessonSystem)")
    if target.execute('SELECT "MigrationId" FROM "__EFMigrationsHistory"').fetchall() != [
        ("20261128090251_InitialPostgres",)
    ]:
        raise ValueError("Expected the InitialPostgres schema")

    columns = {}
    for table, name, kind, identity in target.execute("""
        SELECT table_name, column_name, udt_name, is_identity = 'YES'
        FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name <> '__EFMigrationsHistory'
        ORDER BY table_name, ordinal_position
    """):
        columns.setdefault(table, []).append((name, kind, identity))

    source.execute("SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA='dbo' AND TABLE_TYPE='BASE TABLE' AND TABLE_NAME<>'__EFMigrationsHistory'")
    if {row[0] for row in source.fetchall()} != set(columns):
        raise ValueError("Application tables differ between source and destination")

    order = TopologicalSorter({table: set() for table in columns})
    for child, parent in target.execute("""
        SELECT c.relname, p.relname FROM pg_constraint fk
        JOIN pg_class c ON c.oid=fk.conrelid JOIN pg_class p ON p.oid=fk.confrelid
        WHERE fk.contype='f' AND c.relnamespace='public'::regnamespace AND c.oid<>p.oid
    """):
        order.add(child, parent)

    for table in sorted(columns):
        dest = sql.Identifier("public", table)
        target.execute(sql.SQL("LOCK TABLE {} IN ACCESS EXCLUSIVE MODE").format(dest))
        if target.execute(sql.SQL("SELECT EXISTS (SELECT FROM {} LIMIT 1)").format(dest)).fetchone()[0]:
            raise ValueError(f"Destination table {table} already contains data")

    for table in order.static_order():
        fields = columns[table]
        dest = sql.Identifier("public", table)
        names = sql.SQL(", ").join(sql.Identifier(name) for name, _, _ in fields)
        # All identifiers come from the two matching database schemas.
        quoted = lambda name: "[" + name.replace("]", "]]") + "]"
        source.execute("SELECT " + ", ".join(quoted(name) for name, _, _ in fields) +
                       " FROM dbo." + quoted(table))
        count = 0
        with target.cursor().copy(sql.SQL("COPY {} ({}) FROM STDIN").format(dest, names)) as stream:
            for row in source:
                stream.write_row(tuple(convert(v, kind) for v, (_, kind, _) in zip(row, fields)))
                count += 1
        if target.execute(sql.SQL("SELECT count(*) FROM {}").format(dest)).fetchone()[0] != count:
            raise ValueError(f"Row count mismatch for {table}")
        for name, _, identity in fields:
            if identity:
                source.execute("SELECT last_value FROM sys.identity_columns WHERE object_id=OBJECT_ID(%s)",
                               ("dbo." + table,))
                last_id = source.fetchone()[0]
                if last_id is not None:
                    target.execute(sql.SQL("ALTER TABLE {} ALTER COLUMN {} RESTART WITH {}").format(
                        dest, sql.Identifier(name), sql.Literal(int(last_id) + 1)))
        print(f"{table}: {count}")


if __name__ == "__main__":
    host = os.environ["SQLSERVER_HOST"]
    ca = os.environ.get("SQLSERVER_CA")
    if not ca and host not in {"localhost", "127.0.0.1", "::1"}:
        raise ValueError("Set SQLSERVER_CA for a remote SQL Server connection")
    with pytds.connect(host, port=int(os.getenv("SQLSERVER_PORT", "1433")),
                       user=os.environ["SQLSERVER_USER"], password=os.environ["SQLSERVER_PASSWORD"],
                       database=os.environ["SQLSERVER_DATABASE"], cafile=ca) as src:
        with src.cursor() as source, psycopg.connect(os.environ["POSTGRES_DSN"]) as target:
            source.execute("SET TRANSACTION ISOLATION LEVEL SERIALIZABLE")
            transfer(source, target)
    print("Import committed.")
