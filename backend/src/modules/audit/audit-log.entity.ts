import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

export enum AuditAction {
  Registered = 'auth.registered',
  EmailVerified = 'auth.email_verified',
  LoginSucceeded = 'auth.login_succeeded',
  LoginFailed = 'auth.login_failed',
  Logout = 'auth.logout',
  SessionsRevoked = 'auth.sessions_revoked',
  RefreshTokenReused = 'auth.refresh_token_reused',
  PasswordResetRequested = 'auth.password_reset_requested',
  PasswordChanged = 'auth.password_changed',
  UserInvited = 'users.invited',
  InvitationAccepted = 'users.invitation_accepted',
  UserChanged = 'users.changed',
  ImportStarted = 'imports.started',
  ModelTrainingStarted = 'models.training_started',
  ModelActivated = 'models.activated',
  PredictionsStarted = 'predictions.started',
}

@Entity('audit_log')
export class AuditLog {
  @PrimaryGeneratedColumn('identity', { type: 'bigint' }) id: string;
  @Column({ name: 'user_id', type: 'uuid', nullable: true }) userId: string | null;
  @Column({ type: 'varchar', length: 50 }) action: AuditAction;
  @Column({ name: 'user_agent', type: 'varchar', length: 300, nullable: true }) userAgent: string | null;
  @Column({ type: 'jsonb', nullable: true }) details: Record<string, unknown> | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
}
