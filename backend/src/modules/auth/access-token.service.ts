import { Inject, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { appConfig, type AppConfigType } from '@config/app.config.js';

const TOKEN_TYPE = 'access';

export interface AccessTokenPayload {
  userId: string;
  sessionId: string;
}

/** В payload только идентификаторы: роль и статус берутся из базы при каждом запросе. */
@Injectable()
export class AccessTokenService {
  constructor(
    private readonly jwt: JwtService,
    @Inject(appConfig.KEY) private readonly config: AppConfigType,
  ) {}

  async issue({ userId, sessionId }: AccessTokenPayload): Promise<{ accessToken: string; expiresIn: number }> {
    const { accessSecret, accessTtlSeconds, issuer, audience } = this.config.auth;
    const accessToken = await this.jwt.signAsync(
      { sid: sessionId, typ: TOKEN_TYPE },
      { subject: userId, secret: accessSecret, algorithm: 'HS256', expiresIn: accessTtlSeconds, issuer, audience },
    );
    return { accessToken, expiresIn: accessTtlSeconds };
  }

  async verify(token: string): Promise<AccessTokenPayload | null> {
    const { accessSecret, issuer, audience } = this.config.auth;
    try {
      const payload = await this.jwt.verifyAsync<{ sub?: unknown; sid?: unknown; typ?: unknown }>(token, {
        secret: accessSecret,
        algorithms: ['HS256'],
        issuer,
        audience,
      });
      if (payload.typ !== TOKEN_TYPE || typeof payload.sub !== 'string' || typeof payload.sid !== 'string') return null;
      return { userId: payload.sub, sessionId: payload.sid };
    } catch {
      return null;
    }
  }
}
