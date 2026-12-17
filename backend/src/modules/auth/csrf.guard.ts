import { type CanActivate, type ExecutionContext, HttpStatus, Inject, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { ApiError } from '@common/http/api-error.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';

export const CSRF_HEADER = 'x-requested-with';
export const CSRF_HEADER_VALUE = 'football-stats';

/**
 * Для маршрутов, где браузер сам прикладывает refresh-cookie. Чужой сайт не может добавить
 * этот заголовок без CORS-разрешения, а Origin сверяется с адресом frontend.
 */
@Injectable()
export class CsrfGuard implements CanActivate {
  constructor(@Inject(appConfig.KEY) private readonly config: AppConfigType) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const origin = request.get('origin');
    const isTrustedOrigin = origin === undefined || origin === this.config.frontendUrl;
    if (!isTrustedOrigin || request.get(CSRF_HEADER) !== CSRF_HEADER_VALUE) {
      throw new ApiError(HttpStatus.FORBIDDEN, 'CSRF_REJECTED', 'Запрос отклонён защитой от CSRF');
    }
    return true;
  }
}
