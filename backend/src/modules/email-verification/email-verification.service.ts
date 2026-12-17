import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { MailService } from '@modules/mail/mail.service.js';
import { TokenPurpose } from '@modules/one-time-tokens/one-time-token.entity.js';
import { OneTimeTokensService } from '@modules/one-time-tokens/one-time-tokens.service.js';
import { UserStatus } from '@modules/users/user.enums.js';
import { UsersService } from '@modules/users/users.service.js';

@Injectable()
export class EmailVerificationService {
  constructor(
    private readonly users: UsersService,
    private readonly tokens: OneTimeTokensService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async verify(token: string, meta: RequestMeta): Promise<void> {
    const userId = await this.dataSource.transaction(async (manager) => {
      const id = await this.tokens.consume(token, TokenPurpose.EmailVerification, manager);
      const user = await this.users.findById(id, manager);
      if (user?.status !== UserStatus.Pending) {
        // Заблокированный аккаунт старой ссылкой не разблокировать.
        throw new ApiError(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Ссылка недействительна или срок её действия истёк');
      }
      await this.users.update(id, { status: UserStatus.Active, emailVerifiedAt: new Date() }, manager);
      return id;
    });
    await this.audit.record(AuditAction.EmailVerified, userId, meta);
  }

  /** Ничего не сообщает вызывающему: ответ API одинаков для любых адресов. */
  async resend(email: string): Promise<void> {
    const user = await this.users.findByEmailWithPassword(email);
    if (!user?.passwordHash || user.status !== UserStatus.Pending) return;
    if (await this.tokens.isCoolingDown(user.id, TokenPurpose.EmailVerification)) return;
    this.mail.sendEmailVerification(user.email, await this.tokens.issue(user.id, TokenPurpose.EmailVerification));
  }
}
