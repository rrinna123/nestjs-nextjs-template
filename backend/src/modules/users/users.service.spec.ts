import { QueryFailedError, type Repository } from 'typeorm';
import { toUserDto } from './dto/user.dto.js';
import { User } from './entities/user.entity.js';
import { UsersService } from './users.service.js';

describe('UsersService', () => {
  it('превращает нарушение уникальности email в понятный 409', async () => {
    const duplicate = new QueryFailedError('INSERT', [], Object.assign(new Error('duplicate'), { code: '23505' }));
    const repository = { create: (value: unknown) => value, save: vi.fn().mockRejectedValue(duplicate) };
    const service = new UsersService(repository as unknown as Repository<User>);
    await expect(service.create({ email: 'a@b.co' })).rejects.toMatchObject({ code: 'EMAIL_TAKEN', status: 409 });
  });

  it('не отдаёт хеш пароля в профиле', () => {
    const user = Object.assign(new User(), { id: '1', email: 'a@b.co', passwordHash: 'secret' });
    expect(JSON.stringify(toUserDto(user))).not.toContain('secret');
  });
});
