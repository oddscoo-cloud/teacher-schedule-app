# Перенос существующей установки в PostgreSQL 17

Для новой установки достаточно обычного запуска Compose. Эта процедура предназначена для SQL Server со схемой `20261121085749_AddLessonSystem`. Импорт переносит все прикладные таблицы с исходными ID, связями и хешами паролей в пустую базу со схемой `InitialPostgres`. Приложение использует UTC для моментов времени. Поля PostgreSQL с временем имеют микросекундную точность.

1. Сохраните резервную копию SQL Server и тома `homework_files`. Остановите старые frontend и backend, сохранив работающий SQL Server доступным для чтения. До проверки перехода оставьте прежние данные и образы для отката.
2. В отдельной копии новой версии создайте `.env` с прежними ключами приложения и новым `POSTGRES_PASSWORD`. Используйте отдельное имя проекта Compose, например `docker compose -p teacher-pg` во всех командах ниже. Запустите `docker compose -p teacher-pg up -d --wait db`, затем `docker compose -p teacher-pg build backend` и `docker compose -p teacher-pg run --rm --no-deps backend --migrate-only`.
3. Подключите прежний том вложений по его фактическому имени либо восстановите его резервную копию в новый том. Для подключения прежнего тома поместите рядом с compose-файлом `docker-compose.override.yml`:

   ```yaml
   volumes:
     homework_files:
       external: true
       name: oldproject_homework_files
   ```

4. На машине с Python 3.10+ создайте виртуальное окружение и установите `pip install -r tools/import_sqlserver/requirements.txt`. Задайте переменные окружения для подключения:

   | Переменная | Значение |
   |---|---|
   | `SQLSERVER_HOST`, `SQLSERVER_PORT` | Адрес старой БД и порт (по умолчанию 1433) |
   | `SQLSERVER_DATABASE`, `SQLSERVER_USER`, `SQLSERVER_PASSWORD` | База и учётная запись с правом чтения схемы и всех таблиц |
   | `SQLSERVER_CA` | Путь к PEM-файлу доверенного CA для удалённого SQL Server |
   | `POSTGRES_DSN` | Например, `host=127.0.0.1 port=5432 dbname=teacher_schedule user=teacher_schedule`. Пароль можно передать через `PGPASSWORD` или файл паролей libpq |

5. Выполните `python tools/import_sqlserver/import_data.py`. Скрипт сверяет таблицы, копирует строки в порядке внешних ключей, проверяет количества и настраивает следующие identity-значения. Импорт выполняется одной транзакцией. Запуск на заполненную целевую базу завершится ошибкой.
6. Запустите `docker compose -p teacher-pg up -d --build --wait`. Проверьте вход существующего пользователя, оба баланса, расписание и скачивание существующего вложения. Для отката до открытия записи остановите новый проект и запустите прежний с исходной БД. После появления новых записей в PostgreSQL их потребуется отдельно согласовать перед откатом.
