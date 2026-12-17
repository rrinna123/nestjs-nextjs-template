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
import type { CreateUserDto } from '@modules/users/dto/create-user.dto.js';
import type { User } from '@modules/users/entities/user.entity.js';
import { UserStatus } from '@modules/users/user.enums.js';
import { UsersService } from '@modules/users/users.service.js';

@Injectable()
export class InvitationsService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: OneTimeTokensService,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  /** Повторное приглашение на тот же адрес выпускает новую ссылку и отменяет старую. */
  async invite({ email, role }: CreateUserDto, adminId: string, meta: RequestMeta): Promise<User> {
    const existing = await this.users.findByEmailWithPassword(email);
    const canReinvite = existing?.status === UserStatus.Pending && !existing.passwordHash;
    const { user, token } = await this.dataSource.transaction(async (manager) => {
      const user =
        existing && canReinvite
          ? await this.users.update(existing.id, { role }, manager)
          : await this.users.create({ email, role, status: UserStatus.Pending }, manager);
      return { user, token: await this.tokens.issue(user.id, TokenPurpose.Invitation, manager) };
    });
    this.mail.sendInvitation(user.email, token);
    await this.audit.record(AuditAction.UserInvited, adminId, meta, { targetUserId: user.id, role });
    return user;
  }

  async accept(token: string, displayName: string, password: string, meta: RequestMeta): Promise<void> {
    const passwordHash = await this.passwords.hash(password);
    const userId = await this.dataSource.transaction(async (manager) => {
      const id = await this.tokens.consume(token, TokenPurpose.Invitation, manager);
      const user = await this.users.findById(id, manager);
      if (user?.status !== UserStatus.Pending) {
        throw new ApiError(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Ссылка недействительна или срок её действия истёк');
      }
      const now = new Date();
      await this.users.update(
        id,
        { displayName, passwordHash, passwordChangedAt: now, emailVerifiedAt: now, status: UserStatus.Active },
        manager,
      );
      return id;
    });
    await this.audit.record(AuditAction.InvitationAccepted, userId, meta);
  }
}
