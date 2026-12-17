import { Inject, Injectable } from '@nestjs/common';
import type { CookieOptions, Request, Response } from 'express';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import type { IssuedSession } from '@modules/sessions/sessions.service.js';

@Injectable()
export class RefreshCookieService {
  constructor(@Inject(appConfig.KEY) private readonly config: AppConfigType) {}

  read(request: Request): string | null {
    const value: unknown = request.cookies?.[this.config.auth.refreshCookieName];
    return typeof value === 'string' && value ? value : null;
  }

  write(response: Response, { refreshToken, session }: IssuedSession): void {
    response.cookie(this.config.auth.refreshCookieName, refreshToken, {
      ...this.options(),
      // Без expires cookie исчезнет вместе с закрытием браузера.
      ...(session.persistent ? { expires: session.expiresAt } : {}),
    });
  }

  clear(response: Response): void {
    response.clearCookie(this.config.auth.refreshCookieName, this.options());
  }

  private options(): CookieOptions {
    return {
      httpOnly: true,
      secure: this.config.isProduction,
      sameSite: 'lax',
      path: '/api/v1/auth',
      domain: this.config.auth.cookieDomain,
    };
  }
}
