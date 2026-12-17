import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { InjectDataSource, InjectRepository } from '@nestjs/typeorm';
import { DataSource, type EntityManager, IsNull, MoreThan, Not, Repository } from 'typeorm';
import type { RequestMeta } from '@common/http/request-meta.js';
import { generateOpaqueToken, hashToken } from '@common/security/token.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { User } from '@modules/users/entities/user.entity.js';
import { UserStatus } from '@modules/users/user.enums.js';
import { RefreshSession } from './refresh-session.entity.js';

export interface IssuedSession {
  /** Открытый токен существует только здесь и в cookie, в базе хранится его хеш. */
  refreshToken: string;
  session: RefreshSession;
}

export type RotationResult =
  | { outcome: 'rotated'; issued: IssuedSession; user: User }
  | { outcome: 'invalid' }
  | { outcome: 'reused'; userId: string };

export interface SessionView {
  id: string;
  userAgent: string | null;
  startedAt: Date;
  lastUsedAt: Date;
  expiresAt: Date;
}

@Injectable()
export class SessionsService {
  constructor(
    @InjectRepository(RefreshSession) private readonly sessions: Repository<RefreshSession>,
    @InjectDataSource() private readonly dataSource: DataSource,
    @Inject(appConfig.KEY) private readonly config: AppConfigType,
  ) {}

  create(userId: string, persistent: boolean, meta: RequestMeta): Promise<IssuedSession> {
    const { refreshTtlDays, refreshShortTtlHours } = this.config.auth;
    const lifetimeMs = (persistent ? refreshTtlDays * 24 : refreshShortTtlHours) * 3_600_000;
    return this.insert(this.dataSource.manager, {
      userId,
      persistent,
      familyId: randomUUID(),
      userAgent: meta.userAgent,
      expiresAt: new Date(Date.now() + lifetimeMs),
    });
  }

  /**
   * Меняет refresh-токен на новый. Строка блокируется, поэтому два одновременных
   * запроса с одним токеном не создадут две независимые ветки сессии.
   */
  rotate(refreshToken: string, meta: RequestMeta): Promise<RotationResult> {
    return this.dataSource.transaction(async (manager): Promise<RotationResult> => {
      const presented = await this.lock(manager, { tokenHash: hashToken(refreshToken) });
      if (!presented) return { outcome: 'invalid' };

      let current = presented;
      if (presented.revokedAt) {
        const replacement = await this.findFreshReplacement(manager, presented);
        if (!replacement) {
          // Токен уже был использован: возможно, он украден. Закрываем всю цепочку.
          await this.revokeFamily(presented.familyId, manager);
          return presented.replacedBySessionId
            ? { outcome: 'reused', userId: presented.userId }
            : { outcome: 'invalid' };
        }
        current = replacement;
      }
      if (current.expiresAt <= new Date()) return { outcome: 'invalid' };

      const user = await manager.findOneBy(User, { id: current.userId });
      if (user?.status !== UserStatus.Active) {
        await this.revokeFamily(current.familyId, manager);
        return { outcome: 'invalid' };
      }
      // Срок наследуется: обновление не продлевает вход бесконечно.
      const issued = await this.insert(manager, {
        userId: current.userId,
        persistent: current.persistent,
        familyId: current.familyId,
        userAgent: meta.userAgent,
        expiresAt: current.expiresAt,
      });
      await manager.update(RefreshSession, current.id, {
        revokedAt: new Date(),
        replacedBySessionId: issued.session.id,
      });
      return { outcome: 'rotated', issued, user };
    });
  }

  /** Возвращает владельца, если сессия ещё действует. Вызывается на каждый закрытый запрос. */
  async findActiveUser(familyId: string, userId: string): Promise<User | null> {
    return this.dataSource.manager
      .createQueryBuilder(User, 'user')
      .innerJoin(RefreshSession, 'session', 'session.userId = user.id')
      .where('user.id = :userId AND user.status = :status', { userId, status: UserStatus.Active })
      .andWhere('session.familyId = :familyId AND session.revokedAt IS NULL AND session.expiresAt > now()', { familyId })
      .getOne();
  }

  async findActive(userId: string): Promise<SessionView[]> {
    const active = await this.sessions.find({
      where: { userId, revokedAt: IsNull(), expiresAt: MoreThan(new Date()) },
      order: { createdAt: 'DESC' },
    });
    if (!active.length) return [];
    const starts: { familyId: string; startedAt: Date }[] = await this.sessions
      .createQueryBuilder('session')
      .select('session.familyId', 'familyId')
      .addSelect('min(session.createdAt)', 'startedAt')
      .where('session.familyId IN (:...ids)', { ids: active.map((item) => item.familyId) })
      .groupBy('session.familyId')
      .getRawMany();
    const startedAt = new Map(starts.map((item) => [item.familyId, item.startedAt]));
    return active.map((item) => ({
      id: item.familyId,
      userAgent: item.userAgent,
      startedAt: startedAt.get(item.familyId) ?? item.createdAt,
      lastUsedAt: item.createdAt,
      expiresAt: item.expiresAt,
    }));
  }

  /** Отзывает сессию по refresh-токену. Возвращает владельца, если она была активна. */
  async revokeByToken(refreshToken: string): Promise<string | null> {
    const session = await this.sessions.findOneBy({ tokenHash: hashToken(refreshToken) });
    if (!session) return null;
    return (await this.revokeFamily(session.familyId)) ? session.userId : null;
  }

  /** userId в условии не даёт завершить чужую сессию. */
  async revokeOwn(userId: string, familyId: string): Promise<boolean> {
    const result = await this.sessions.update({ userId, familyId, revokedAt: IsNull() }, { revokedAt: new Date() });
    return Boolean(result.affected);
  }

  async revokeAll(userId: string, options: { manager?: EntityManager; exceptId?: string } = {}): Promise<number> {
    const result = await (options.manager ?? this.dataSource.manager).update(
      RefreshSession,
      { userId, revokedAt: IsNull(), ...(options.exceptId ? { familyId: Not(options.exceptId) } : {}) },
      { revokedAt: new Date() },
    );
    return result.affected ?? 0;
  }

  private async revokeFamily(familyId: string, manager = this.dataSource.manager): Promise<boolean> {
    const result = await manager.update(RefreshSession, { familyId, revokedAt: IsNull() }, { revokedAt: new Date() });
    return Boolean(result.affected);
  }

  /**
   * Если вкладку перезагрузили до получения новой cookie, браузер честно пришлёт старый
   * токен ещё раз. В течение нескольких секунд это не считается кражей.
   */
  private async findFreshReplacement(manager: EntityManager, used: RefreshSession): Promise<RefreshSession | null> {
    const graceMs = this.config.auth.refreshReuseGraceSeconds * 1000;
    if (!used.replacedBySessionId || Date.now() - used.revokedAt!.getTime() >= graceMs) return null;
    const replacement = await this.lock(manager, { id: used.replacedBySessionId });
    return replacement && !replacement.revokedAt ? replacement : null;
  }

  private lock(manager: EntityManager, where: { id: string } | { tokenHash: string }): Promise<RefreshSession | null> {
    return manager.findOne(RefreshSession, { where, lock: { mode: 'pessimistic_write' } });
  }

  private async insert(
    manager: EntityManager,
    values: Pick<RefreshSession, 'userId' | 'persistent' | 'familyId' | 'userAgent' | 'expiresAt'>,
  ): Promise<IssuedSession> {
    const refreshToken = generateOpaqueToken();
    const session = await manager.save(
      manager.create(RefreshSession, { ...values, tokenHash: hashToken(refreshToken) }),
    );
    return { refreshToken, session };
  }
}
