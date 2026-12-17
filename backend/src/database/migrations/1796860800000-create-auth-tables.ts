import type { MigrationInterface, QueryRunner } from 'typeorm';

export class CreateAuthTables1796860800000 implements MigrationInterface {
  name = 'CreateAuthTables1796860800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email VARCHAR(255) NOT NULL UNIQUE CHECK (email = lower(email)),
        password_hash VARCHAR(255),
        display_name VARCHAR(100),
        role VARCHAR(20) NOT NULL DEFAULT 'user' CHECK (role IN ('admin', 'user')),
        status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'blocked')),
        email_verified_at TIMESTAMPTZ,
        password_changed_at TIMESTAMPTZ,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        CHECK (status <> 'active' OR password_hash IS NOT NULL)
      );

      CREATE TABLE refresh_sessions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        token_hash CHAR(64) NOT NULL UNIQUE,
        family_id UUID NOT NULL,
        persistent BOOLEAN NOT NULL DEFAULT false,
        user_agent VARCHAR(300),
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        revoked_at TIMESTAMPTZ,
        replaced_by_session_id UUID REFERENCES refresh_sessions(id) ON DELETE SET NULL
      );
      CREATE INDEX idx_refresh_sessions_active_user ON refresh_sessions (user_id) WHERE revoked_at IS NULL;
      CREATE INDEX idx_refresh_sessions_family ON refresh_sessions (family_id);

      CREATE TABLE one_time_tokens (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        purpose VARCHAR(30) NOT NULL CHECK (purpose IN ('email_verification', 'password_reset', 'invitation')),
        token_hash CHAR(64) NOT NULL UNIQUE,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at TIMESTAMPTZ NOT NULL,
        used_at TIMESTAMPTZ
      );
      CREATE INDEX idx_one_time_tokens_user_purpose ON one_time_tokens (user_id, purpose, created_at DESC);

      CREATE TABLE audit_log (
        id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
        user_id UUID REFERENCES users(id) ON DELETE SET NULL,
        action VARCHAR(50) NOT NULL,
        user_agent VARCHAR(300),
        details JSONB,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );
      CREATE INDEX idx_audit_log_user ON audit_log (user_id, created_at DESC);
      CREATE INDEX idx_audit_log_action ON audit_log (action, created_at DESC);
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE audit_log, one_time_tokens, refresh_sessions, users');
  }
}
