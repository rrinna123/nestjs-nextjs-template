import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { PasswordService } from '@common/security/password.service.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { MailService } from '@modules/mail/mail.service.js';
import { TokenPurpose } from '@modules/one-time-tokens/one-time-token.entity.js';
import { OneTimeTokensService } from '@modules/one-time-tokens/one-time-tokens.service.js';
import { SessionsService } from '@modules/sessions/sessions.service.js';
import { UserStatus } from '@modules/users/user.enums.js';
import { UsersService } from '@modules/users/users.service.js';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: OneTimeTokensService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Ничего не сообщает вызывающему: ответ API одинаков для любых адресов. */
  async request(email: string, meta: RequestMeta): Promise<void> {
    const user = await this.users.findByEmailWithPassword(email);
    if (!user?.passwordHash || user.status === UserStatus.Blocked) return;
    if (await this.tokens.isCoolingDown(user.id, TokenPurpose.PasswordReset)) return;
    this.mail.sendPasswordReset(user.email, await this.tokens.issue(user.id, TokenPurpose.PasswordReset));
    await this.audit.record(AuditAction.PasswordResetRequested, user.id, meta);
  }

  async reset(token: string, password: string, meta: RequestMeta): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    const userId = await this.dataSource.transaction(async (manager) => {
      const id = await this.tokens.consume(token, TokenPurpose.PasswordReset, manager);
      const user = await this.users.findById(id, manager);
      if (!user || user.status === UserStatus.Blocked) {
        throw new ApiError(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Ссылка недействительна или срок её действия истёк');
      }
      const now = new Date();
      await this.users.update(
        id,
        {
          passwordHash,
          passwordChangedAt: now,
          // Ссылка пришла на этот же адрес, значит владение почтой уже подтверждено.
          ...(user.status === UserStatus.Pending ? { status: UserStatus.Active, emailVerifiedAt: now } : {}),
        },
        manager,
      );
      await this.sessions.revokeAll(id, { manager });
      return id;
    });
    await this.audit.record(AuditAction.PasswordChanged, userId, meta, { method: 'reset' });
  }

  /** Смена пароля вошедшим пользователем: текущая сессия остаётся, остальные завершаются. */
  async change(
    { id, sessionId }: { id: string; sessionId: string },
    currentPassword: string,
    newPassword: string,
    meta: RequestMeta,
  ): Promise<void> {
    const user = await this.users.findByIdWithPassword(id);
    if (!(await this.passwords.verify(user?.passwordHash, currentPassword))) {
      throw new ApiError(HttpStatus.BAD_REQUEST, 'CURRENT_PASSWORD_INVALID', 'Текущий пароль введён неверно', [
        { field: 'currentPassword', message: 'Текущий пароль введён неверно' },
      ]);
    }
    const passwordHash = await this.passwords.hash(newPassword);
    await this.dataSource.transaction(async (manager) => {
      await this.users.update(id, { passwordHash, passwordChangedAt: new Date() }, manager);
      await this.sessions.revokeAll(id, { manager, exceptId: sessionId });
    });
    await this.audit.record(AuditAction.PasswordChanged, id, meta, { method: 'change' });
  }
}
