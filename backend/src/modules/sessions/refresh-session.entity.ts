import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from 'typeorm';

/**
 * Одна строка — один выданный refresh-токен. Строки одного входа объединяет familyId:
 * для пользователя это и есть «сессия» на устройстве.
 */
@Entity('refresh_sessions')
export class RefreshSession {
  @PrimaryGeneratedColumn('uuid') id: string;
  @Column({ name: 'user_id', type: 'uuid' }) userId: string;
  @Column({ name: 'token_hash', type: 'char', length: 64, unique: true }) tokenHash: string;
  @Column({ name: 'family_id', type: 'uuid' }) familyId: string;
  /** «Запомнить меня»: cookie переживает закрытие браузера. */
  @Column({ type: 'boolean', default: false }) persistent: boolean;
  @Column({ name: 'user_agent', type: 'varchar', length: 300, nullable: true }) userAgent: string | null;
  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' }) createdAt: Date;
  @Column({ name: 'expires_at', type: 'timestamptz' }) expiresAt: Date;
  @Column({ name: 'revoked_at', type: 'timestamptz', nullable: true }) revokedAt: Date | null;
  @Column({ name: 'replaced_by_session_id', type: 'uuid', nullable: true }) replacedBySessionId: string | null;
}
