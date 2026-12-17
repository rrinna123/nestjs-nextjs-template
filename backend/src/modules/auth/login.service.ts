import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { PasswordService } from '@common/security/password.service.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { type IssuedSession, SessionsService } from '@modules/sessions/sessions.service.js';
import type { User } from '@modules/users/entities/user.entity.js';
import { UserStatus } from '@modules/users/user.enums.js';
import { UsersService } from '@modules/users/users.service.js';
import type { LoginDto } from './dto/auth.dto.js';

@Injectable()
export class LoginService {
  constructor(
    private readonly users: UsersService,
    private readonly passwords: PasswordService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  /**
   * Двухфакторный вход встраивается сюда: после проверки пароля, но до создания сессии.
   */
  async login(dto: LoginDto, meta: RequestMeta): Promise<{ user: User; issued: IssuedSession }> {
    const user = await this.users.findByEmailWithPassword(dto.email);
    if (!(await this.passwords.verify(user?.passwordHash, dto.password)) || !user) {
      await this.audit.record(AuditAction.LoginFailed, user?.id ?? null, meta, { reason: 'credentials' });
      throw new ApiError(HttpStatus.UNAUTHORIZED, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
    }
    // Статус раскрывается только тому, кто уже доказал знание пароля.
    if (user.status !== UserStatus.Active) {
      await this.audit.record(AuditAction.LoginFailed, user.id, meta, { reason: user.status });
      throw user.status === UserStatus.Blocked
        ? new ApiError(HttpStatus.FORBIDDEN, 'ACCOUNT_BLOCKED', 'Аккаунт заблокирован. Обратитесь к администратору')
        : new ApiError(HttpStatus.FORBIDDEN, 'EMAIL_NOT_VERIFIED', 'Сначала подтвердите email по ссылке из письма');
    }
    const issued = await this.sessions.create(user.id, dto.rememberMe, meta);
    await this.audit.record(AuditAction.LoginSucceeded, user.id, meta);
    return { user, issued };
  }
}
