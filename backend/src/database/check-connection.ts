import pg from 'pg';
import type { AppConfigType } from '@config/app.config.js';

const HINTS: Record<string, string> = {
  ECONNREFUSED: 'PostgreSQL не запущен или слушает другой порт.',
  ENOTFOUND: 'Не найден адрес сервера базы (DB_HOST).',
  ETIMEDOUT: 'Сервер базы не ответил вовремя.',
  '28P01': 'Неверный пользователь или пароль (DB_USER / DB_PASSWORD).',
  '28000': 'Этому пользователю вход в базу запрещён.',
  '3D000': 'Базы с таким именем нет (DB_NAME).',
};

export class DatabaseUnavailableError extends Error {}

/** Проверка до старта приложения: вместо длинного стека выдаёт понятную причину. */
export async function assertDatabaseAvailable(config: AppConfigType): Promise<void> {
  const { host, port, name, user, password, ssl } = config.database;
  const client = new pg.Client({
    host, port, database: name, user, password, ssl, connectionTimeoutMillis: 5_000,
  });
  try {
    await client.connect();
    await client.query('SELECT 1');
  } catch (error) {
    const code = (error as { code?: string }).code ?? '';
    throw new DatabaseUnavailableError(
      `Нет подключения к PostgreSQL ${host}:${port}/${name}. ` +
        `${HINTS[code] ?? (error as Error).message}\n` +
        'Запустите базу (npm run db:start в папке backend) и проверьте DB_* в backend/.env.',
    );
  } finally {
    await client.end().catch(() => undefined);
  }
}
