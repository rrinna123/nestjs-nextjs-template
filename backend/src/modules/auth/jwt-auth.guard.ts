import { type CanActivate, type ExecutionContext, HttpStatus, Injectable } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ApiError } from '@common/http/api-error.js';
import { type AuthenticatedRequest, IS_PUBLIC_KEY } from '@modules/authorization/authorization.decorators.js';
import { SessionsService } from '@modules/sessions/sessions.service.js';
import { AccessTokenService } from './access-token.service.js';

@Injectable()
export class JwtAuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly accessTokens: AccessTokenService,
    private readonly sessions: SessionsService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [context.getHandler(), context.getClass()]);
    if (isPublic) return true;

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = /^Bearer ([\w.-]+)$/i.exec(request.get('authorization') ?? '')?.[1];
    const payload = token ? await this.accessTokens.verify(token) : null;
    // Проверка сессии делает выход и блокировку мгновенными, а не «через 15 минут».
    const user = payload && (await this.sessions.findActiveUser(payload.sessionId, payload.userId));
    if (!user) throw new ApiError(HttpStatus.UNAUTHORIZED, 'UNAUTHORIZED', 'Требуется вход в систему');
    request.user = Object.assign(user, { sessionId: payload.sessionId });
    return true;
  }
}
