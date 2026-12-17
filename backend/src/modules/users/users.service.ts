import { HttpStatus, Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { type EntityManager, QueryFailedError, Repository } from 'typeorm';
import { ApiError } from '@common/http/api-error.js';
import { toPage } from '@common/http/pagination.js';
import { toUserDto, type UsersQueryDto } from './dto/user.dto.js';
import { User } from './entities/user.entity.js';

type NewUser = Pick<User, 'email'> &
  Partial<Pick<User, 'passwordHash' | 'displayName' | 'role' | 'status' | 'emailVerifiedAt' | 'passwordChangedAt'>>;

@Injectable()
export class UsersService {
  constructor(@InjectRepository(User) private readonly users: Repository<User>) {}

  findById(id: string, manager?: EntityManager): Promise<User | null> {
    return this.repository(manager).findOneBy({ id });
  }

  findByEmail(email: string): Promise<User | null> {
    return this.users.findOneBy({ email });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.withPassword().where('user.email = :email', { email }).getOne();
  }

  findByIdWithPassword(id: string, manager?: EntityManager): Promise<User | null> {
    return this.withPassword(manager).where('user.id = :id', { id }).getOne();
  }

  async create(values: NewUser, manager?: EntityManager): Promise<User> {
    const repository = this.repository(manager);
    try {
      return await repository.save(repository.create(values));
    } catch (error) {
      // Уникальность проверяет база: предварительный SELECT не спас бы от гонки.
      if (error instanceof QueryFailedError && error.driverError.code === '23505') {
        throw new ApiError(HttpStatus.CONFLICT, 'EMAIL_TAKEN', 'Этот email уже зарегистрирован', [
          { field: 'email', message: 'Этот email уже зарегистрирован' },
        ]);
      }
      throw error;
    }
  }

  async update(id: string, values: Partial<NewUser>, manager?: EntityManager): Promise<User> {
    const result = await this.repository(manager).update(id, values);
    const user = result.affected ? await this.findById(id, manager) : null;
    if (!user) throw new ApiError(HttpStatus.NOT_FOUND, 'USER_NOT_FOUND', 'Пользователь не найден');
    return user;
  }

  async findAll(query: UsersQueryDto) {
    const [items, total] = await this.users.findAndCount({
      where: query.status ? { status: query.status } : {},
      order: { createdAt: query.order ?? 'desc' },
      skip: (query.page - 1) * query.limit,
      take: query.limit,
    });
    return toPage(items.map(toUserDto), total, query);
  }

  private withPassword(manager?: EntityManager) {
    return this.repository(manager).createQueryBuilder('user').addSelect('user.passwordHash');
  }

  private repository(manager?: EntityManager): Repository<User> {
    return manager ? manager.getRepository(User) : this.users;
  }
}
