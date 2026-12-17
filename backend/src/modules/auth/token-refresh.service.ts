import { HttpStatus, Injectable } from '@nestjs/common';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { type IssuedSession, SessionsService } from '@modules/sessions/sessions.service.js';
import type { User } from '@modules/users/entities/user.entity.js';

@Injectable()
export class TokenRefreshService {
  constructor(
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
  ) {}

  async refresh(refreshToken: string | null, meta: RequestMeta): Promise<{ user: User; issued: IssuedSession }> {
    const result = refreshToken ? await this.sessions.rotate(refreshToken, meta) : { outcome: 'invalid' as const };
    if (result.outcome === 'rotated') return result;
    if (result.outcome === 'reused') {
      await this.audit.record(AuditAction.RefreshTokenReused, result.userId, meta);
    }
    throw new ApiError(HttpStatus.UNAUTHORIZED, 'SESSION_EXPIRED', 'Сессия завершена. Войдите снова');
  }
}
