import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { PasswordService } from '@common/security/password.service.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { MailService } from '@modules/mail/mail.service.js';
import { TokenPurpose } from '@modules/one-time-tokens/one-time-token.entity.js';
import { OneTimeTokensService } from '@modules/one-time-tokens/one-time-tokens.service.js';
import { UserRole, UserStatus } from '@modules/users/user.enums.js';
import { UsersService } from '@modules/users/users.service.js';
import type { RegisterDto } from './dto/auth.dto.js';

@Injectable()
export class RegistrationService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly tokens: OneTimeTokensService,
    private readonly mail: MailService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly config: AppConfigType,
  ) {}

  async register(dto: RegisterDto, meta: RequestMeta): Promise<void> {
    if (!this.config.auth.registrationEnabled) {
      throw new ApiError(HttpStatus.FORBIDDEN, 'REGISTRATION_DISABLED', 'Регистрация закрыта. Попросите приглашение у администратора');
    }
    const passwordHash = await this.passwords.hash(dto.password);
    const { user, token } = await this.dataSource.transaction(async (manager) => {
      const user = await this.users.create(
        {
          email: dto.email,
          displayName: dto.displayName,
          passwordHash,
          passwordChangedAt: new Date(),
          // Роль задаёт сервер. Поле role в запросе отклоняется валидацией.
          role: UserRole.User,
          status: UserStatus.Pending,
        },
        manager,
      );
      return { user, token: await this.tokens.issue(user.id, TokenPurpose.EmailVerification, manager) };
    });
    this.mail.sendEmailVerification(user.email, token);
    await this.audit.record(AuditAction.Registered, user.id, meta);
  }
}
