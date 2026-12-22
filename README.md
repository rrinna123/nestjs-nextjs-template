# Football Stats

Футбольная статистика и аналитика матчей. Backend на NestJS и PostgreSQL, frontend на Next.js.

## Запуск

Нужен Node.js 20.19+, 22.13+ или 24.11+. Для прогнозов нужен ещё Python 3.10+ (без него сайт работает, но без прогнозов). PostgreSQL отдельно ставить не нужно: он скачается вместе с зависимостями.

В PowerShell, в корне проекта:

```powershell
npm.cmd start
```

Команда сама:

1. создаст `backend/.env` со случайными секретами;
2. установит зависимости (в первый раз несколько минут);
3. запустит PostgreSQL на порту 5433 и применит миграции;
4. спросит email и пароль первого администратора;
5. импортирует футбольные данные, если база пустая;
6. запустит Python-сервис прогнозов, обучит модель и рассчитает прогнозы;
7. запустит backend и frontend.

| Адрес | Что там |
|---|---|
| http://localhost:3000 | сайт |
| http://localhost:3001/api/docs | Swagger |
| http://localhost:3001/api/v1/health | проверка API и базы |

Остановить всё: `Ctrl+C`. Следующий запуск — та же команда, выполненные шаги пропускаются.

**Где письма.** Пока не настроен SMTP, письма подтверждения и сброса пароля сохраняются файлами в `backend/.mail`. Откройте последний `.html` в браузере и нажмите кнопку. Для реальной отправки задайте в `backend/.env` `MAIL_TRANSPORT=smtp` и `SMTP_*`.

**Регистрация.** В `.env.example` она открыта, чтобы её можно было показать. `REGISTRATION_ENABLED=false` закрывает её: новые аккаунты создаются только приглашением из раздела «Настройки».

## Команды backend

Выполняются в папке `backend`. Всем, кроме `db:start` и `test`, нужна запущенная база.

| Команда | Действие |
|---|---|
| `npm.cmd run db:start` | только база |
| `npm.cmd run migration:run` | применить миграции |
| `npm.cmd run migration:revert` | отменить последнюю миграцию |
| `npm.cmd run admin:create` | создать администратора или задать ему новый пароль |
| `npm.cmd run import:run` | импорт из копии в проекте, `-- --github` берёт свежие файлы |
| `npm.cmd run predictions:run` | пересчитать прогнозы активной моделью |
| `npm.cmd run ml:export` | выгрузить выборку для модели в `ml-service/data/matches.csv` |
| `npm.cmd test` | модульные тесты |
| `npm.cmd run test:e2e` | тесты API на отдельной базе `football_stats_test` |

Вместо встроенной базы подойдёт любая PostgreSQL 15+: укажите её в `DB_*`. Есть и `docker-compose.yml`.

## Структура

- `backend/src/modules/` — модули API, по одному на область.
- `backend/src/database/migrations/` — схема базы. Вручную таблицы не создаются.
- `backend/data/openfootball-europe/` — копия исходных файлов импорта.
- `ml-service/` — Python-сервис прогнозов (FastAPI).
- `frontend/src/app/` — страницы, `frontend/src/features/` — код разделов.
- `docs/` — документация. Начните с `07-decisions.md` (решения и ограничения), `08-auth-api.md` (авторизация) и `09-predictions.md` (прогнозы).
