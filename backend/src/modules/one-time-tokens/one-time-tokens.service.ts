import { HttpStatus, Inject, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource, type EntityManager, IsNull, MoreThan } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { generateOpaqueToken, hashToken } from '@common/security/token.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { OneTimeToken, TokenPurpose } from './one-time-token.entity.js';

@Injectable()
export class OneTimeTokensService {
  constructor(
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly config: AppConfigType,
  ) {}

  /** Новый токен отменяет прежние того же назначения: действует только последняя ссылка. */
  async issue(userId: string, purpose: TokenPurpose, manager: EntityManager = this.dataSource.manager): Promise<string> {
    const token = generateOpaqueToken();
    await manager.update(OneTimeToken, { userId, purpose, usedAt: IsNull() }, { usedAt: new Date() });
    await manager.insert(OneTimeToken, {
      userId,
      purpose,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + this.lifetimeMs(purpose)),
    });
    return token;
  }

  /** Не даёт засыпать чужой почтовый ящик письмами. */
  async isCoolingDown(userId: string, purpose: TokenPurpose): Promise<boolean> {
    const since = new Date(Date.now() - this.config.auth.resendCooldownSeconds * 1000);
    return this.dataSource.manager.existsBy(OneTimeToken, { userId, purpose, createdAt: MoreThan(since) });
  }

  /**
   * Проверка и погашение — один UPDATE, поэтому две одновременные попытки
   * не смогут использовать токен дважды.
   */
  async consume(token: string, purpose: TokenPurpose, manager: EntityManager): Promise<string> {
    const result = await manager
      .createQueryBuilder()
      .update(OneTimeToken)
      .set({ usedAt: () => 'now()' })
      .where('token_hash = :hash AND purpose = :purpose AND used_at IS NULL AND expires_at > now()', {
        hash: hashToken(token),
        purpose,
      })
      .returning('user_id')
      .execute();
    const userId = (result.raw as { user_id: string }[])[0]?.user_id;
    if (!userId) {
      throw new ApiError(HttpStatus.BAD_REQUEST, 'TOKEN_INVALID', 'Ссылка недействительна или срок её действия истёк');
    }
    return userId;
  }

  private lifetimeMs(purpose: TokenPurpose): number {
    const { emailTokenTtlHours, passwordResetTtlMinutes, invitationTtlHours } = this.config.auth;
    switch (purpose) {
      case TokenPurpose.EmailVerification:
        return emailTokenTtlHours * 3_600_000;
      case TokenPurpose.PasswordReset:
        return passwordResetTtlMinutes * 60_000;
      case TokenPurpose.Invitation:
        return invitationTtlHours * 3_600_000;
    }
  }
}
