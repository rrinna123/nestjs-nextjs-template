import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { RequestMeta } from '@common/http/request-meta.js';
import { type AuditAction, AuditLog } from './audit-log.entity.js';

/** В details нельзя передавать пароли, токены и ссылки с токенами. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(@InjectRepository(AuditLog) private readonly log: Repository<AuditLog>) {}

  /** Сбой журнала не должен ломать действие пользователя, поэтому ошибка только логируется. */
  async record(
    action: AuditAction,
    userId: string | null,
    meta: RequestMeta,
    details?: Record<string, string | number | boolean>,
  ): Promise<void> {
    try {
      await this.log.save(this.log.create({ action, userId, userAgent: meta.userAgent, details: details ?? null }));
    } catch (error) {
      this.logger.error(`Не удалось записать событие ${action}`, (error as Error).stack);
    }
  }
}
