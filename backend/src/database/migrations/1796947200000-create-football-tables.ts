import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateFootballTables1796947200000 implements MigrationInterface {
  name = 'CreateFootballTables1796947200000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE countries (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name VARCHAR(100) NOT NULL UNIQUE,
        code VARCHAR(10) NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE competitions (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        country_id INTEGER REFERENCES countries(id),
        code VARCHAR(30) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        type VARCHAR(20) NOT NULL CHECK (type IN ('league', 'cup', 'international')),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE NULLS NOT DISTINCT (country_id, name)
      );

      CREATE TABLE seasons (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        name VARCHAR(20) NOT NULL UNIQUE,
        start_year SMALLINT NOT NULL,
        end_year SMALLINT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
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
        UNIQUE (competition_id, season_id)
      );
      CREATE INDEX idx_competition_seasons_season ON competition_seasons (season_id);

      CREATE TABLE teams (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        country_id INTEGER NOT NULL REFERENCES countries(id),
        name VARCHAR(150) NOT NULL,
        short_name VARCHAR(50),
        logo_url TEXT,
        manually_edited BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (country_id, name)
      );

      CREATE TABLE data_sources (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        code VARCHAR(50) NOT NULL UNIQUE,
        name VARCHAR(150) NOT NULL,
        url TEXT,
        license VARCHAR(200),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE matches (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        competition_season_id INTEGER NOT NULL REFERENCES competition_seasons(id),
        home_team_id INTEGER NOT NULL REFERENCES teams(id),
        away_team_id INTEGER NOT NULL REFERENCES teams(id),
        source_id INTEGER NOT NULL REFERENCES data_sources(id),
        source_match_id VARCHAR(250) NOT NULL,
        match_date DATE NOT NULL,
        kickoff_at TIMESTAMPTZ,
        matchday SMALLINT,
        venue VARCHAR(150),
        status VARCHAR(20) NOT NULL DEFAULT 'scheduled'
          CHECK (status IN ('scheduled', 'live', 'finished', 'postponed', 'cancelled')),
        is_awarded BOOLEAN NOT NULL DEFAULT false,
        home_score SMALLINT CHECK (home_score >= 0),
        away_score SMALLINT CHECK (away_score >= 0),
        home_score_ht SMALLINT CHECK (home_score_ht >= 0),
        away_score_ht SMALLINT CHECK (away_score_ht >= 0),
        manually_edited BOOLEAN NOT NULL DEFAULT false,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (source_id, source_match_id),
        CHECK (home_team_id <> away_team_id),
        CHECK ((home_score IS NULL) = (away_score IS NULL)),
        CHECK ((home_score_ht IS NULL) = (away_score_ht IS NULL)),
        CHECK (status <> 'finished' OR home_score IS NOT NULL)
      );
      CREATE INDEX idx_matches_season_date ON matches (competition_season_id, match_date);
      CREATE INDEX idx_matches_status_date ON matches (status, match_date);
      CREATE INDEX idx_matches_home_team ON matches (home_team_id, match_date DESC);
      CREATE INDEX idx_matches_away_team ON matches (away_team_id, match_date DESC);

      CREATE TABLE team_match_stats (
        match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        team_id INTEGER NOT NULL REFERENCES teams(id),
        possession_pct SMALLINT CHECK (possession_pct BETWEEN 0 AND 100),
        shots SMALLINT CHECK (shots >= 0),
        shots_on_target SMALLINT CHECK (shots_on_target >= 0),
        corners SMALLINT CHECK (corners >= 0),
        yellow_cards SMALLINT CHECK (yellow_cards >= 0),
        red_cards SMALLINT CHECK (red_cards >= 0),
        PRIMARY KEY (match_id, team_id)
      );

      CREATE TABLE import_runs (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        source_id INTEGER NOT NULL REFERENCES data_sources(id),
        started_by UUID REFERENCES users(id) ON DELETE SET NULL,
        origin VARCHAR(20) NOT NULL CHECK (origin IN ('snapshot', 'github')),
        datasets TEXT[] NOT NULL,
        status VARCHAR(30) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'running', 'completed', 'completed_with_errors', 'failed')),
        total_count INTEGER NOT NULL DEFAULT 0,
        created_count INTEGER NOT NULL DEFAULT 0,
        updated_count INTEGER NOT NULL DEFAULT 0,
        skipped_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        started_at TIMESTAMPTZ,
        finished_at TIMESTAMPTZ
      );
      CREATE INDEX idx_import_runs_created ON import_runs (created_at DESC);
      -- Не больше одного незавершённого импорта одновременно.
      CREATE UNIQUE INDEX uq_import_runs_active ON import_runs ((true)) WHERE status IN ('pending', 'running');

      CREATE TABLE import_errors (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        run_id INTEGER NOT NULL REFERENCES import_runs(id) ON DELETE CASCADE,
        source_file VARCHAR(255),
        line_number INTEGER,
        raw_record TEXT,
        message TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_import_errors_run ON import_errors (run_id, id);

      INSERT INTO data_sources (code, name, url, license) VALUES
        ('openfootball-europe', 'openfootball/europe', 'https://github.com/openfootball/europe', 'CC0-1.0');
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DROP TABLE import_errors, import_runs, team_match_stats, matches, data_sources,
        teams, competition_seasons, seasons, competitions, countries
    `);
  }
}
