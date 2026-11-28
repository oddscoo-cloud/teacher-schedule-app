# Backend

ASP.NET Core API приложения Teacher Schedule App.

## Конфигурация

Настройки читаются из `appsettings.json` и переопределяются переменными
окружения ASP.NET Core.

| Настройка | Переменная | Назначение |
|---|---|---|
| `ConnectionStrings:DefaultConnection` | `ConnectionStrings__DefaultConnection` | PostgreSQL |
| `Jwt:SecretKey` | `Jwt__SecretKey` | Подпись JWT |
| `Jwt:Issuer` | `Jwt__Issuer` | Issuer JWT |
| `Jwt:Audience` | `Jwt__Audience` | Audience JWT |
| `Bootstrap:SecretKey` | `Bootstrap__SecretKey` | Bootstrap-секрет |
| `HomeworkFiles:StoragePath` | `HomeworkFiles__StoragePath` | Каталог файлов |
| `Dashboard:LowBalanceThreshold` | `Dashboard__LowBalanceThreshold` | Порог остатка |
| `Dashboard:HighDebtThreshold` | `Dashboard__HighDebtThreshold` | Порог долга |

Не храните production-секреты в Git. В Docker они передаются из `.env`.

## Сборка и тесты

```powershell
dotnet build backend.sln --no-restore
dotnet test backend.sln --no-restore --verbosity normal
dotnet ef migrations has-pending-model-changes --no-build
dotnet ef migrations list --no-build
```

Для генерации идемпотентного SQL-скрипта:

```powershell
dotnet ef migrations script --idempotent
```

Реальное применение миграции к отдельной тестовой БД выполняется только после
создания backup и запуска доступного PostgreSQL.

## Основные API-группы

- `/api/auth` — вход и standalone-регистрация
- `/api/bootstrap` — закрытый bootstrap школы
- `/api/SchoolAdmin` — управление школой
- `/api/students` — студенты, назначения и заметки
- `/api/courses` — каталог курсов
- `/api/students/{studentId}/finance` — цена, платежи и корректировки
- `/api/lessons` и `/api/lessons/series`
- `/api/homework`
- `/api/dashboard/today`

Все workspace-данные проверяются на сервере по JWT-роли и активному членству.
