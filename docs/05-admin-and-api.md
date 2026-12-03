# Админ-панель, роли и согласование с API

## 1. Что может администратор

| Сущность | Просмотр | Создание | Редактирование | Архивация | Импорт |
|---|---|---|---|---|---|
| Страны | ✔ | ✔ | ✔ | ✔ | ✔ |
| Соревнования | ✔ | ✔ | ✔ | ✔ | ✔ |
| Сезоны | ✔ | ✔ | ✔ | ✔ | ✔ |
| Команды | ✔ | ✔ | ✔ | ✔ | ✔ |
| Игроки | ✔ | ✔ | ✔ | ✔ | ✔ |
| Матчи | ✔ | ✔ | ✔ | ✔ | ✔ |
| События матча | ✔ | ✔ | ✔ | ✔* | ✔ |
| Составы | ✔ | ✔ | ✔ | ✔* | ✔ |
| Статистика | ✔ | ✔ | ✔ | ✔* | ✔ |
| Пользователи | ✔ | ✔ | ✔ | ✔ (деактивация) | не применимо |
| Запуски импорта | ✔ | ✔ (запуск) | не применимо | не применимо | не применимо |

\* События, составы и статистика не архивируются отдельно от матча. «Архивация» для них означает удаление записи с занесением в audit_log. Матч целиком архивируется через archived_at.

## 2. Роли и права

| Роль | Что может |
|---|---|
| admin | Всё: просмотр, создание, редактирование, архивация, импорт, управление пользователями |
| editor | Просматривать, создавать и редактировать данные. Без архивации, импорта и управления пользователями |
| viewer | Только просмотр данных |

Как устроено:
- users -> user_roles -> roles -> role_permissions -> permissions.
- Право записывается как «сущность:действие», например matches:update, teams:archive, imports:run.
- Новая роль (например, «модератор импорта» с правами imports:read и imports:run) добавляется строками в roles и role_permissions. Код не меняется.
- Проверка прав делается на бэкенде (Guard в NestJS). Фронтенд только скрывает недоступные кнопки, защитой это не является.

## 3. Архивация

- У основных таблиц есть archived_at. NULL значит запись активна.
- Списки в админке по умолчанию показывают только активные записи, есть фильтр «показать архив».
- Архивную запись можно восстановить (archived_at снова NULL).
- Физически записи не удаляются, чтобы не терять связи и историю.

## 4. Аудит изменений

Таблица audit_log хранит: кто (user_id), что сделал (action), с какой сущностью (entity_type, entity_id), старые и новые значения (old_values, new_values) и когда.

## 5. Согласование с API на NestJS

Модули NestJS: auth, users, countries, competitions, seasons, teams, players, matches (с событиями, составами и статистикой), imports, audit. Каждый модуль соответствует группе таблиц.

Для каждого справочника одинаковый набор: GET /api/ресурс (список), GET /api/ресурс/:id, POST /api/ресурс, PATCH /api/ресурс/:id, POST /api/ресурс/:id/archive, POST /api/ресурс/:id/restore.

| Ресурс | Эндпоинты | Таблицы |
|---|---|---|
| Страны | /api/countries | countries |
| Соревнования | /api/competitions | competitions |
| Сезоны | /api/seasons | seasons |
| Соревнования в сезоне | /api/competition-seasons, /:id/teams | competition_seasons, competition_season_teams |
| Команды | /api/teams, /:id/aliases | teams, team_aliases |
| Игроки | /api/players | players |
| Матчи | /api/matches | matches |
| События матча | /api/matches/:id/events | match_events |
| Составы | /api/matches/:id/lineups | match_lineups |
| Статистика | /api/matches/:id/stats | team_match_stats, player_match_stats |
| Источники | /api/sources | data_sources |
| Импорт | POST /api/imports, GET /api/imports, GET /api/imports/:id, GET /api/imports/:id/errors, POST /api/imports/:id/reprocess | import_runs, import_raw_records, import_errors |
| Пользователи и роли | /api/users, /api/roles | users, roles, user_roles, role_permissions |
| Вход | POST /api/auth/login, GET /api/auth/me | users |

Списки принимают параметры: page, limit, search, archived. Матчи дополнительно: competitionSeasonId, teamId, dateFrom, dateTo, status.

Пример: поля таблицы matches превращаются в DTO (в API имена в camelCase, в базе в snake_case, ORM их сопоставляет):

```ts
export class CreateMatchDto {
  competitionSeasonId: number;
  homeTeamId: number;
  awayTeamId: number;
  matchDate: string;
  kickoffAt?: string;
  matchday?: number;
  stage?: string;
  status?: 'scheduled' | 'live' | 'finished' | 'postponed' | 'cancelled';
  homeScore?: number;
  awayScore?: number;
}
```

## 6. Админ-панель на Next.js

```
/login
/dashboard
/matches              список с фильтрами
/matches/new          создание матча
/matches/[id]         карточка: редактирование, события, составы, статистика
/teams, /teams/[id]
/players, /players/[id]
/competitions
/seasons
/countries
/imports              список запусков и кнопка «Новый импорт»
/imports/[id]         детали запуска, ошибки, кнопка «Повторить»
/users                только для admin
```

Структура папок в проекте соответствует шаблону из прошлого задания: страницы лежат в `frontend/src/app/`, код каждой фичи в `frontend/src/features/<фича>/`, а модули API в `backend/src/modules/<фича>/`.