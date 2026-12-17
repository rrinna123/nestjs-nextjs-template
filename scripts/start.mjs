// Запускает весь проект одной командой: npm start.
// Каждый шаг можно повторять: уже сделанное пропускается. --setup-only не запускает серверы.
import { spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { connect } from 'node:net';
import { join, resolve } from 'node:path';
import { parseEnv } from 'node:util';

const root = resolve(import.meta.dirname, '..');
const backend = join(root, 'backend');
const frontend = join(root, 'frontend');
const setupOnly = process.argv.includes('--setup-only');
const children = [];
let stopping = false;

function step(text) {
  console.log(`\n> ${text}`);
}

function run(args, cwd) {
  return new Promise((done, fail) => {
    const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
    child.on('error', fail);
    child.on('exit', (code) => (code === 0 ? done() : fail(new Error('Шаг не выполнен, причина указана выше.'))));
  });
}

function installDependencies(cwd, name) {
  const lock = createHash('sha256').update(readFileSync(join(cwd, 'package-lock.json'))).digest('hex');
  const marker = join(cwd, 'node_modules', '.football-stats-lock');
  if (existsSync(marker) && readFileSync(marker, 'utf8') === lock) return;
  step(`Устанавливаю зависимости: ${name} (в первый раз несколько минут)`);
  return new Promise((done, fail) => {
    // В Windows npm — это npm.cmd, он запускается только через оболочку.
    const child = spawn('npm ci --no-audit --no-fund', { cwd, stdio: 'inherit', shell: true });
    child.on('error', fail);
    child.on('exit', (code) => {
      if (code !== 0) return fail(new Error(`Не удалось установить зависимости: ${name}. Закройте другие запущенные серверы проекта и повторите.`));
      writeFileSync(marker, lock);
      done();
    });
  });
}

function prepareEnv() {
  const backendEnv = join(backend, '.env');
  if (!existsSync(backendEnv)) {
    step('Создаю backend/.env со случайными секретами');
    const secret = () => randomBytes(48).toString('base64url');
    const content = readFileSync(join(backend, '.env.example'), 'utf8')
      .replace(/^DB_PASSWORD=.*$/m, () => `DB_PASSWORD=${secret()}`)
      .replace(/^JWT_ACCESS_SECRET=.*$/m, () => `JWT_ACCESS_SECRET=${secret()}`);
    writeFileSync(backendEnv, content);
  }
  const frontendEnv = join(frontend, '.env.local');
  if (!existsSync(frontendEnv)) writeFileSync(frontendEnv, readFileSync(join(frontend, '.env.example')));
  return parseEnv(readFileSync(backendEnv, 'utf8'));
}

function isPortOpen(host, port) {
  return new Promise((done) => {
    const socket = connect({ host, port: Number(port), timeout: 2000 });
    const finish = (result) => {
      socket.destroy();
      done(result);
    };
    socket.on('connect', () => finish(true));
    socket.on('timeout', () => finish(false));
    socket.on('error', () => finish(false));
  });
}

async function startDatabase({ DB_HOST = 'localhost', DB_PORT = '5433' }) {
  if (await isPortOpen(DB_HOST, DB_PORT)) {
    step(`База уже запущена на ${DB_HOST}:${DB_PORT}`);
    return;
  }
  step('Запускаю PostgreSQL');
  const child = spawn(process.execPath, ['scripts/local-postgres.mjs'], {
    cwd: backend,
    stdio: ['ignore', 'inherit', 'inherit', 'ipc'],
  });
  children.push(child);
  await new Promise((done, fail) => {
    child.once('message', done);
    child.once('exit', () => fail(new Error('PostgreSQL не запустился, причина указана выше.')));
  });
}

function startServer(name, args, cwd) {
  const child = spawn(process.execPath, args, { cwd, stdio: 'inherit' });
  children.push(child);
  child.on('exit', (code) => {
    if (stopping) return;
    console.error(`\n${name} остановился (код ${code}).`);
    void stop(1);
  });
}

async function stop(code = 0) {
  if (stopping) return;
  stopping = true;
  await Promise.all(
    children.filter((child) => child.exitCode === null && child.signalCode === null).map(
      (child) =>
        new Promise((done) => {
          child.once('exit', done);
          if (child.connected) child.send('stop');
          else child.kill();
          setTimeout(done, 8000).unref();
        }),
    ),
  );
  process.exit(code);
}

process.on('SIGINT', () => void stop());
process.on('SIGTERM', () => void stop());

try {
  const [major, minor] = process.versions.node.split('.').map(Number);
  const isSupported = (major === 20 && minor >= 19) || (major === 22 && minor >= 13) || (major === 24 && minor >= 11) || major > 24;
  if (!isSupported) {
    throw new Error(`Нужен Node.js 20.19+, 22.13+ или 24.11+. Сейчас установлен ${process.versions.node}. Обновление: https://nodejs.org`);
  }
  const env = prepareEnv();
  const apiPort = env.PORT || '3001';
  if (!setupOnly) {
    for (const port of [apiPort, '3000']) {
      if (await isPortOpen('localhost', port)) throw new Error(`Порт ${port} занят. Остановите старый сервер проекта (Ctrl+C в его окне) и повторите.`);
    }
  }
  await installDependencies(backend, 'backend');
  await installDependencies(frontend, 'frontend');
  await startDatabase(env);
  step('Собираю backend');
  await run(['node_modules/@nestjs/cli/bin/nest.js', 'build'], backend);
  step('Применяю миграции');
  await run(['dist/cli/migrate.js'], backend);
  step('Проверяю администратора');
  await run(['dist/cli/create-admin.js', '--if-missing'], backend);
  step('Проверяю футбольные данные');
  await run(['dist/cli/import.js', '--if-empty'], backend);
  if (setupOnly) {
    console.log('\nГотово. Запуск: npm start');
    await stop();
  }
  step('Запускаю серверы. Сайт: http://localhost:3000. Остановить всё: Ctrl+C');
  startServer('Backend', ['dist/main.js'], backend);
  startServer('Frontend', ['node_modules/next/dist/bin/next', 'dev', '--webpack'], frontend);
} catch (error) {
  console.error(`\nОшибка: ${error.message}`);
  await stop(1);
}
