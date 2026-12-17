import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectDataSource } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import type { RequestMeta } from '@common/http/request-meta.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { SessionsService } from '@modules/sessions/sessions.service.js';
import type { UpdateUserDto } from './dto/update-user.dto.js';
import type { User } from './entities/user.entity.js';
import { UserStatus } from './user.enums.js';
import { UsersService } from './users.service.js';

/** Смена роли и блокировка: действует сразу, потому что сессии пользователя отзываются. */
@Injectable()
export class UsersAdminService {
  constructor(
    private readonly users: UsersService,
    private readonly sessions: SessionsService,
    private readonly audit: AuditService,
    @InjectDataSource() private readonly dataSource: DataSource,
  ) {}

  async update(id: string, dto: UpdateUserDto, adminId: string, meta: RequestMeta): Promise<User> {
    if (id === adminId) {
      // Иначе единственный администратор мог бы закрыть доступ самому себе.
      throw new ApiError(HttpStatus.FORBIDDEN, 'SELF_UPDATE_FORBIDDEN', 'Нельзя менять собственную роль или статус');
    }
    const user = await this.dataSource.transaction(async (manager) => {
      const current = await this.users.findById(id, manager);
      if (!current) throw new ApiError(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'Пользователь не найден');
      if (dto.status && current.status === UserStatus.Pending) {
        throw new ApiError(HttpStatus.CONFLICT, 'USER_PENDING', 'Пользователь ещё не подтвердил email');
      }
      const changes = {
        ...(dto.role ? { role: dto.role } : {}),
        ...(dto.status ? { status: dto.status } : {}),
      };
      if (!Object.keys(changes).length) return current;
      await this.sessions.revokeAll(id, { manager });
      return this.users.update(id, changes, manager);
    });
    await this.audit.record(AuditAction.UserChanged, adminId, meta, { targetUserId: id, ...dto });
    return user;
  }
}
