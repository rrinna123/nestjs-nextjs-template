import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreatePredictionTables1797638400000 implements MigrationInterface {
  name = 'CreatePredictionTables1797638400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE model_versions (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        model_code VARCHAR(30) NOT NULL,
        version INTEGER NOT NULL CHECK (version > 0),
        params JSONB NOT NULL,
        status VARCHAR(20) NOT NULL DEFAULT 'training' CHECK (status IN ('training', 'ready', 'failed')),
        is_active BOOLEAN NOT NULL DEFAULT false,
        trained_at TIMESTAMPTZ,
        data_from DATE,
        data_to DATE,
        training_matches INTEGER,
        report JSONB,
        error_message TEXT,
        created_by UUID REFERENCES users(id) ON DELETE SET NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (model_code, version),
        CHECK (NOT is_active OR status = 'ready')
      );
      -- Активной может быть только одна версия.
      CREATE UNIQUE INDEX uq_model_versions_active ON model_versions ((true)) WHERE is_active;
      CREATE UNIQUE INDEX uq_model_versions_training ON model_versions ((true)) WHERE status = 'training';

      CREATE TABLE prediction_runs (
        id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        model_version_id INTEGER NOT NULL REFERENCES model_versions(id),
        started_by UUID REFERENCES users(id) ON DELETE SET NULL,
        competition_id INTEGER REFERENCES competitions(id),
        match_ids INTEGER[],
        status VARCHAR(30) NOT NULL DEFAULT 'pending'
          CHECK (status IN ('pending', 'running', 'completed', 'completed_with_errors', 'failed')),
        total_count INTEGER NOT NULL DEFAULT 0,
        created_count INTEGER NOT NULL DEFAULT 0,
        skipped_count INTEGER NOT NULL DEFAULT 0,
        error_count INTEGER NOT NULL DEFAULT 0,
        errors JSONB NOT NULL DEFAULT '[]',
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        started_at TIMESTAMPTZ,
        finished_at TIMESTAMPTZ
      );
      CREATE INDEX idx_prediction_runs_created ON prediction_runs (created_at DESC);
      CREATE UNIQUE INDEX uq_prediction_runs_active ON prediction_runs ((true)) WHERE status IN ('pending', 'running');

      CREATE TABLE predictions (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        match_id INTEGER NOT NULL REFERENCES matches(id) ON DELETE CASCADE,
        model_version_id INTEGER NOT NULL REFERENCES model_versions(id),
        run_id INTEGER REFERENCES prediction_runs(id) ON DELETE SET NULL,
        -- Повторный расчёт не удаляет старый прогноз, а снимает с него этот флаг.
        is_current BOOLEAN NOT NULL DEFAULT true,
        home_win_prob NUMERIC(6, 5) NOT NULL,
        draw_prob NUMERIC(6, 5) NOT NULL,
        away_win_prob NUMERIC(6, 5) NOT NULL,
        expected_home_goals NUMERIC(5, 3) NOT NULL CHECK (expected_home_goals >= 0),
        expected_away_goals NUMERIC(5, 3) NOT NULL CHECK (expected_away_goals >= 0),
        over_1_5_prob NUMERIC(6, 5) NOT NULL,
        over_2_5_prob NUMERIC(6, 5) NOT NULL,
        over_3_5_prob NUMERIC(6, 5) NOT NULL,
        over_4_5_prob NUMERIC(6, 5) NOT NULL,
        both_teams_score_prob NUMERIC(6, 5) NOT NULL,
        top_scores JSONB NOT NULL,
        features JSONB NOT NULL,
        warnings JSONB NOT NULL DEFAULT '[]',
        training_matches INTEGER NOT NULL,
        data_from DATE,
        data_to DATE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (home_win_prob BETWEEN 0 AND 1 AND draw_prob BETWEEN 0 AND 1 AND away_win_prob BETWEEN 0 AND 1),
        CHECK (abs(home_win_prob + draw_prob + away_win_prob - 1) < 0.0001),
        CHECK (over_4_5_prob <= over_3_5_prob AND over_3_5_prob <= over_2_5_prob AND over_2_5_prob <= over_1_5_prob AND over_1_5_prob <= 1),
        CHECK (both_teams_score_prob BETWEEN 0 AND 1)
      );
      CREATE UNIQUE INDEX uq_predictions_current ON predictions (match_id) WHERE is_current;
      CREATE INDEX idx_predictions_match ON predictions (match_id, created_at DESC);
      CREATE INDEX idx_predictions_model ON predictions (model_version_id, created_at DESC);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE predictions, prediction_runs, model_versions');
  }
}
