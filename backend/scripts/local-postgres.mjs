// Локальный PostgreSQL для разработки. Программа скачивается вместе с npm-зависимостями,
// отдельная установка не нужна. Данные лежат в backend/.postgres и переживают перезапуск.
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadEnvFile } from 'node:process';
import EmbeddedPostgres from 'embedded-postgres';

const backendDir = resolve(import.meta.dirname, '..');
const envFile = join(backendDir, '.env');
if (!existsSync(envFile)) {
  console.error('Нет файла backend/.env. Выполните npm run setup в корне проекта.');
  process.exit(1);
}
loadEnvFile(envFile);

const { DB_PORT = '5433', DB_NAME = 'football_stats', DB_USER = 'football', DB_PASSWORD } = process.env;
const databaseDir = join(backendDir, '.postgres');
const server = new EmbeddedPostgres({
  databaseDir,
  user: DB_USER,
  password: DB_PASSWORD,
  port: Number(DB_PORT),
  persistent: true,
  // Явная кодировка: иначе Windows взяла бы кодировку системы и кириллица бы ломалась.
  initdbFlags: ['--encoding=UTF8', '--locale=C', '--locale-provider=builtin', '--builtin-locale=C.UTF-8'],
  onLog: () => undefined,
  onError: (message) => {
    if (message) console.error(String(message));
  },
});

try {
  if (!existsSync(join(databaseDir, 'PG_VERSION'))) await server.initialise();
  await server.start();
  const client = server.getPgClient('postgres', '127.0.0.1');
  await client.connect();
  const { rowCount } = await client.query('SELECT 1 FROM pg_database WHERE datname = $1', [DB_NAME]);
  await client.end();
  if (!rowCount) await server.createDatabase(DB_NAME);
} catch (error) {
  console.error(`PostgreSQL не запустился: ${error?.message ?? 'подробности выше'}`);
  console.error(`Проверьте, не занят ли порт ${DB_PORT}.`);
  process.exit(1);
}
console.log(`PostgreSQL готов: localhost:${DB_PORT}/${DB_NAME}. Остановить: Ctrl+C`);

let stopping = false;
async function stop() {
  if (stopping) return;
  stopping = true;
  await server.stop().catch(() => undefined);
  process.exit(0);
}
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
// Родительский скрипт просит остановиться сообщением: сигналы в Windows работают иначе.
process.on('message', (message) => message === 'stop' && void stop());
process.on('disconnect', () => void stop());
process.send?.('ready');
setInterval(() => undefined, 1 << 30);
