import { createInterface } from 'node:readline/promises';
import { isEmail } from 'class-validator';
import { DataSource } from 'typeorm';
import { PasswordService } from '@common/security/password.service.js';
import { normalizeEmail } from '@common/validation/fields.js';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { createDataSourceOptions } from '@database/data-source-options.js';
import { RefreshSession } from '@modules/sessions/refresh-session.entity.js';
import { User } from '@modules/users/entities/user.entity.js';
import { UserRole, UserStatus } from '@modules/users/user.enums.js';

/**
 * Создаёт администратора в обход публичного API. Email и пароль спрашивает в терминале
 * или берёт из ADMIN_EMAIL и ADMIN_PASSWORD. Существующему пользователю даёт роль admin и новый пароль.
 * Флаг --if-missing: ничего не делать, если администратор уже есть.
 */
async function main(): Promise<void> {
  loadEnv();
  const config = appConfig();
  await assertDatabaseAvailable(config);
  const dataSource = await new DataSource(createDataSourceOptions(config)).initialize();
  try {
    const users = dataSource.getRepository(User);
    if (process.argv.includes('--if-missing') && (await users.existsBy({ role: UserRole.Admin }))) {
      console.log('Администратор уже создан.');
      return;
    }
    const { email, password } = await readCredentials();
    const now = new Date();
    await dataSource.transaction(async (manager) => {
      const existing = await manager.findOneBy(User, { email });
      const values = {
        email,
        displayName: existing?.displayName ?? 'Администратор',
        passwordHash: await new PasswordService().hash(password),
        role: UserRole.Admin,
        status: UserStatus.Active,
        emailVerifiedAt: existing?.emailVerifiedAt ?? now,
        passwordChangedAt: now,
      };
      if (existing) {
        await manager.update(User, existing.id, values);
        await manager.delete(RefreshSession, { userId: existing.id });
      } else {
        await manager.insert(User, values);
      }
    });
    console.log(`Администратор ${email} готов. Войдите на ${config.frontendUrl}/login`);
  } finally {
    await dataSource.destroy();
  }
}

async function readCredentials(): Promise<{ email: string; password: string }> {
  const problem = (email: string, password: string) => {
    if (!isEmail(email)) return 'Некорректный email.';
    if (password.length < 10 || password.length > 128 || !/\p{L}/u.test(password) || !/\d/.test(password)) {
      return 'Пароль: от 10 до 128 символов, хотя бы одна буква и одна цифра.';
    }
    return null;
  };
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
    const email = normalizeEmail(process.env.ADMIN_EMAIL);
    const error = problem(email, process.env.ADMIN_PASSWORD);
    if (error) throw new Error(error);
    return { email, password: process.env.ADMIN_PASSWORD };
  }
  if (!process.stdin.isTTY) throw new Error('Задайте ADMIN_EMAIL и ADMIN_PASSWORD или запустите команду в терминале.');
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (;;) {
      const email = normalizeEmail(await terminal.question('Email администратора: '));
      const password = await terminal.question('Пароль (от 10 символов, буквы и цифры): ');
      const error = problem(email, password);
      if (!error) return { email, password };
      console.log(error);
    }
  } finally {
    terminal.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
