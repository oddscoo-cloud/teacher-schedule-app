# Teacher Schedule App

MVP-платформа для расписания и работы преподавателя с одной школьной
организацией и отдельными standalone-пространствами.

## Быстрый запуск через Docker Compose

Требуется Docker Engine для Linux-контейнеров и Compose v2. Подходит также Docker Desktop.

```powershell
Copy-Item .env.example .env
docker compose up --build --detach
docker compose ps
docker compose logs -f backend
```

Сервисы:

- Frontend: http://localhost:3000
- Backend: http://localhost:5101
- SQL Server: порт `1433`

Для остановки выполните `docker compose down`. Команда сохраняет volumes
`sql_data` и `homework_files`. Для полной очистки тестовой БД используйте
только на изолированной тестовой копии:

```powershell
docker compose down -v
```

## Локальная разработка

```powershell
Set-Location backend
dotnet build backend.sln --no-restore
dotnet test backend.sln --no-restore

Set-Location ../frontend
npm ci
npm test -- --watchAll=false --runInBand
npm run build
```

## Bootstrap школы

Настройте `BOOTSTRAP_SECRET` в `.env`, запустите сервисы и вызовите
`POST /api/bootstrap/create-school-admin` с секретом и данными администратора.
После создания администратор может войти, пригласить преподавателя и управлять
общей школьной базой.

Standalone-преподаватель самостоятельно регистрируется через
`POST /api/auth/register/teacher`. Standalone-ученик подтверждается самим
преподавателем; школьный ученик подтверждается администратором и назначается
преподавателю.

Администратор вызывает `POST /api/SchoolAdmin/invite-teacher` с email. Для нового преподавателя ответ содержит одноразовый `invitationCode`. Администратор передаёт его преподавателю лично. Для активации преподаватель отправляет `email`, `invitationCode`, `password`, `firstName` и `lastName` в `POST /api/auth/accept-teacher-invitation`. Для действующего преподавателя приглашение добавляет школьное пространство к его учётной записи.

Ученик регистрируется через `POST /api/auth/register/student` с email, паролем, именем, фамилией, `userType: "student"` и идентификатором получателя заявки (`schoolId` или `standaloneTeacherId`). Получатель видит заявку в `GET /api/students?status=pending`. Для школьной заявки используется `POST /api/SchoolAdmin/confirm-student` с `studentId` и `teacherId`, для личной — `POST /api/teacher/confirm-student` с `studentId`.

## Проверка задачи 7

Из корня отдельной тестовой копии с заполненным `.env` и работающим стеком выполните команды ниже. Используются Bash, Python 3 и Node.js 22+. Скрипты создают тестовые учётные записи, задания и две отдельные БД. Проверка сохранности входит под учётной записью ученика после пересоздания сервисов и сверяет оценку и контрольную сумму PNG.

```bash
bash verification/migrations.sh
export MVP_FIXTURE_FILE="$(mktemp)"
node --env-file=.env verification/scenarios.mjs
docker compose up -d --force-recreate --wait
curl --retry 30 --retry-delay 2 --retry-connrefused -fsS http://localhost:5101/api/bootstrap/status
node --env-file=.env verification/persistence.mjs
```

## Роли и данные

- Администратор школы управляет школой, студентами, курсами и назначениями.
- Школьный преподаватель видит только назначенных ему учеников.
- Standalone-преподаватель видит только собственное standalone-пространство.
- Ученик видит только собственный профиль, задания и разрешённые данные.
- Межпространственный доступ запрещён серверными проверками роли и workspace.

## Финансовые правила

Остаток занятий и денежный баланс считаются независимо. Деньги хранятся как
`decimal` в UAH. Денежный долг положительный, предоплата отрицательная.
Проведённое занятие списывает одну оплаченную единицу и создаёт начисление.
Отмена менее чем за 5 часов списывает единицу и начисляет стоимость; отмена
ровно за 5 часов или раньше свободна от начисления. Повторные и переносные
операции не создают повторные начисления.

Тарифы сохраняют историю с датой начала действия. Корректировка оплаты создаёт
аудируемую запись с обязательной причиной и поддерживает идемпотентность.

## Часовой пояс и расписание

Время экземпляров и серии хранится в UTC-связанных или явных UTC-моментных
полях согласно модели EF Core. Серия задаётся IANA/системной зоной, например
`Europe/Kyiv`. Повторения материализуются ограниченно и поддерживают редактирование
одного экземпляра или будущих экземпляров серии. В MVP еженедельное расписание задаётся серией.
Дашборд и календарь используют часовой пояс браузера. Для прямого запроса
`GET /api/dashboard/today` зону задаёт параметр `timeZone` (по умолчанию UTC).

## Файлы домашних заданий

- Форматы: JPEG и PNG.
- Максимальный размер каждого файла: 5 MiB.
- Файлы хранятся вне web root.
- Docker volume: `homework_files`.
- Путь задаётся `FILE_STORAGE_PATH` или `HomeworkFiles:StoragePath`.
- Исполняемые файлы и публичные прямые ссылки на вложения не поддерживаются.

## Переменные окружения

- `MSSQL_SA_PASSWORD` — пароль SQL Server для локальной среды.
- `JWT_SIGNING_KEY` — ключ подписи JWT.
- `BOOTSTRAP_SECRET` — закрытый bootstrap-секрет администратора.
- `FILE_STORAGE_PATH` — каталог файлов домашних заданий.
- `REACT_APP_API_URL` — URL backend API для frontend-сборки.
- `ConnectionStrings__DefaultConnection` — строка подключения SQL Server.

Не публикуйте `.env` и не используйте демонстрационные секреты в production.

## Известные ограничения

- Поддерживается одна школа на инсталляцию.
- Google/Telegram OAuth не реализованы.
- Push и Telegram-уведомления не реализованы.
- Двусторонние комментарии и статусы зачёт/незачёт в заданиях не реализованы.
- Legacy-слоты без даты и часового пояса не импортируются автоматически.


## Troubleshooting

- `dockerDesktopLinuxEngine` недоступен: запустите Docker Desktop и дождитесь
  состояния Engine running.
- Порт занят: проверьте `1433`, `5101`, `3000`.
- Миграции не применились: проверьте SQL healthcheck и логи
  `docker compose logs db backend`.
- Файлы не сохраняются: проверьте volume `homework_files` и право записи в
  `/app/App_Data/homework`.
