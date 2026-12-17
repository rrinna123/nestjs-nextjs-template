-- Проект полной модели данных. Таблицы создаются миграциями: backend/src/database/migrations.
-- Чем они отличаются от этого файла и почему: docs/07-decisions.md.

CREATE TABLE countries (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(100) NOT NULL UNIQUE,
    code VARCHAR(10) UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ
);

CREATE TABLE competitions (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_id INTEGER REFERENCES countries(id),
    name VARCHAR(150) NOT NULL,
    type VARCHAR(20) NOT NULL CHECK (type IN ('league', 'cup', 'international')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ,
    UNIQUE NULLS NOT DISTINCT (country_id, name)
);

CREATE TABLE seasons (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    name VARCHAR(20) NOT NULL UNIQUE,
    start_year SMALLINT NOT NULL,
    end_year SMALLINT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ,
    CHECK (end_year >= start_year)
);

CREATE TABLE competition_seasons (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_id INTEGER NOT NULL REFERENCES competitions(id),
    season_id INTEGER NOT NULL REFERENCES seasons(id),
    start_date DATE,
    end_date DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ,
    UNIQUE (competition_id, season_id)
);

CREATE TABLE teams (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_id INTEGER NOT NULL REFERENCES countries(id),
    name VARCHAR(150) NOT NULL,
    short_name VARCHAR(50),
    team_type VARCHAR(10) NOT NULL DEFAULT 'club' CHECK (team_type IN ('club', 'national')),
    founded_year SMALLINT,
    manually_edited BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ,
    UNIQUE (country_id, name)
);

CREATE TABLE competition_season_teams (
    competition_season_id INTEGER NOT NULL REFERENCES competition_seasons(id) ON DELETE CASCADE,
    team_id INTEGER NOT NULL REFERENCES teams(id),
    PRIMARY KEY (competition_season_id, team_id)
);

CREATE TABLE players (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    country_id INTEGER REFERENCES countries(id),
    full_name VARCHAR(200) NOT NULL,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    birth_date DATE,
    position VARCHAR(2) CHECK (position IN ('GK', 'DF', 'MF', 'FW')),
    manually_edited BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ
);

CREATE TABLE matches (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    competition_season_id INTEGER NOT NULL REFERENCES competition_seasons(id),
    home_team_id INTEGER NOT NULL REFERENCES teams(id),
    away_team_id INTEGER NOT NULL REFERENCES teams(id),
    match_date DATE NOT NULL,
    kickoff_at TIMESTAMPTZ,
    matchday SMALLINT,
    stage VARCHAR(50),
    status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
        CHECK (status IN ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
    home_score SMALLINT CHECK (home_score >= 0),
    away_score SMALLINT CHECK (away_score >= 0),
    home_score_ht SMALLINT CHECK (home_score_ht >= 0),
    away_score_ht SMALLINT CHECK (away_score_ht >= 0),
    manually_edited BOOLEAN NOT NULL DEFAULT false,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    archived_at TIMESTAMPTZ,
    CHECK (home_team_id <> away_team_id)
);

CREATE TABLE match_events (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    team_id INTEGER NOT NULL REFERENCES teams(id),
    player_id INTEGER REFERENCES players(id),
    related_player_id INTEGER REFERENCES players(id),
    event_type VARCHAR(20) NOT NULL CHECK (event_type IN (
        'goal', 'own_goal', 'penalty_goal', 'penalty_missed',
        'yellow_card', 'second_yellow', 'red_card', 'substitution')),
    minute SMALLINT NOT NULL CHECK (minute >= 0),
    added_minute SMALLINT CHECK (added_minute >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE match_lineups (
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES players(id),
    team_id INTEGER NOT NULL REFERENCES teams(id),
    is_starter BOOLEAN NOT NULL DEFAULT true,
    shirt_number SMALLINT,
    position VARCHAR(2) CHECK (position IN ('GK', 'DF', 'MF', 'FW')),
    PRIMARY KEY (match_id, player_id)
);

CREATE TABLE team_match_stats (
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    team_id INTEGER NOT NULL REFERENCES teams(id),
    possession_pct SMALLINT CHECK (possession_pct BETWEEN 0 AND 100),
    shots SMALLINT,
    shots_on_target SMALLINT,
    corners SMALLINT,
    fouls SMALLINT,
    offsides SMALLINT,
    yellow_cards SMALLINT,
    red_cards SMALLINT,
    extra JSONB,
    PRIMARY KEY (match_id, team_id)
);

CREATE TABLE player_match_stats (
    match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
    player_id INTEGER NOT NULL REFERENCES players(id),
    team_id INTEGER NOT NULL REFERENCES teams(id),
    minutes_played SMALLINT CHECK (minutes_played BETWEEN 0 AND 150),
    goals SMALLINT,
    assists SMALLINT,
    shots SMALLINT,
    yellow_cards SMALLINT,
    red_cards SMALLINT,
    extra JSONB,
    PRIMARY KEY (match_id, player_id)
);

CREATE TABLE data_sources (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(50) NOT NULL UNIQUE,
    name VARCHAR(150) NOT NULL,
    url TEXT,
    format VARCHAR(10) NOT NULL CHECK (format IN ('csv', 'json', 'api', 'other')),
    license VARCHAR(200),
    priority SMALLINT NOT NULL DEFAULT 100,
    is_active BOOLEAN NOT NULL DEFAULT true,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE external_refs (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_id INTEGER NOT NULL REFERENCES data_sources(id),
    entity_type VARCHAR(20) NOT NULL CHECK (entity_type IN (
        'country', 'competition', 'season', 'team', 'player', 'match')),
    external_id VARCHAR(200) NOT NULL,
    entity_id INTEGER NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (source_id, entity_type, external_id)
);

CREATE TABLE team_aliases (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    team_id INTEGER NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
    alias VARCHAR(150) NOT NULL,
    source_id INTEGER REFERENCES data_sources(id),
    UNIQUE (team_id, alias)
);

CREATE TABLE users (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE roles (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(30) NOT NULL UNIQUE,
    name VARCHAR(100) NOT NULL
);

CREATE TABLE permissions (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    code VARCHAR(60) NOT NULL UNIQUE
);

CREATE TABLE role_permissions (
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    permission_id INTEGER NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
    PRIMARY KEY (role_id, permission_id)
);

CREATE TABLE user_roles (
    user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role_id INTEGER NOT NULL REFERENCES roles(id) ON DELETE CASCADE,
    PRIMARY KEY (user_id, role_id)
);

CREATE TABLE import_runs (
    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    source_id INTEGER NOT NULL REFERENCES data_sources(id),
    started_by INTEGER REFERENCES users(id),
    retry_of_run_id INTEGER REFERENCES import_runs(id),
    file_name VARCHAR(255),
    file_hash CHAR(64),
    status VARCHAR(10) NOT NULL DEFAULT 'running'
        CHECK (status IN ('running', 'success', 'partial', 'failed')),
    total_count INTEGER NOT NULL DEFAULT 0,
    created_count INTEGER NOT NULL DEFAULT 0,
    updated_count INTEGER NOT NULL DEFAULT 0,
    skipped_count INTEGER NOT NULL DEFAULT 0,
    error_count INTEGER NOT NULL DEFAULT 0,
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    finished_at TIMESTAMPTZ
);

CREATE TABLE import_raw_records (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id INTEGER NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,
    entity_type VARCHAR(20) NOT NULL,
    external_id VARCHAR(200),
    payload JSONB NOT NULL,
    status VARCHAR(10) NOT NULL DEFAULT 'new'
        CHECK (status IN ('new', 'processed', 'skipped', 'error')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE import_errors (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    run_id INTEGER NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,
    raw_record_id BIGINT REFERENCES import_raw_records(id) ON DELETE CASCADE,
    message TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE audit_log (
    id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    action VARCHAR(20) NOT NULL
        CHECK (action IN ('create', 'update', 'archive', 'restore', 'delete', 'import')),
    entity_type VARCHAR(30) NOT NULL,
    entity_id INTEGER,
    old_values JSONB,
    new_values JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_matches_season_date ON matches (competition_season_id, match_date);
CREATE INDEX idx_matches_home_team ON matches (home_team_id);
CREATE INDEX idx_matches_away_team ON matches (away_team_id);
CREATE INDEX idx_match_events_match ON match_events (match_id);
CREATE INDEX idx_match_events_player ON match_events (player_id);
CREATE INDEX idx_match_lineups_player ON match_lineups (player_id);
CREATE INDEX idx_players_name_birth ON players (full_name, birth_date);
CREATE INDEX idx_team_aliases_alias ON team_aliases (alias);
CREATE INDEX idx_external_refs_entity ON external_refs (entity_type, entity_id);
CREATE INDEX idx_raw_records_run_status ON import_raw_records (run_id, status);
CREATE INDEX idx_import_runs_source ON import_runs (source_id, started_at DESC);
CREATE INDEX idx_audit_entity ON audit_log (entity_type, entity_id);

INSERT INTO roles (code, name) VALUES
    ('admin', 'Администратор'),
    ('editor', 'Редактор'),
    ('viewer', 'Наблюдатель');

INSERT INTO permissions (code)
SELECT e || ':' || a
FROM unnest(ARRAY['countries', 'competitions', 'seasons', 'teams', 'players',
                  'matches', 'match_events', 'match_lineups', 'match_stats']) AS e
CROSS JOIN unnest(ARRAY['read', 'create', 'update', 'archive', 'import']) AS a;

INSERT INTO permissions (code) VALUES
    ('users:read'), ('users:create'), ('users:update'), ('users:archive'),
    ('imports:read'), ('imports:run');

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p WHERE r.code = 'admin';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'editor'
  AND split_part(p.code, ':', 2) IN ('read', 'create', 'update')
  AND p.code NOT LIKE 'users:%'
  AND p.code NOT LIKE 'imports:%';

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r, permissions p
WHERE r.code = 'viewer'
  AND split_part(p.code, ':', 2) = 'read'
  AND p.code NOT LIKE 'users:%'
  AND p.code NOT LIKE 'imports:%';