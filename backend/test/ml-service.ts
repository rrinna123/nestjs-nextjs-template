import { type ChildProcess, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { createServer } from 'node:net';
import { join, resolve } from 'node:path';

export const ML_TOKEN = 'test-ml-token-that-is-long-enough-1234567890';

/** Python из ml-service/.venv, а если его нет — системный. */
function pythonPath(serviceDir: string): string {
  for (const candidate of [join(serviceDir, '.venv', 'Scripts', 'python.exe'), join(serviceDir, '.venv', 'bin', 'python')]) {
    if (existsSync(candidate)) return candidate;
  }
  return process.platform === 'win32' ? 'python' : 'python3';
}

function freePort(): Promise<number> {
  return new Promise((done) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as { port: number };
      server.close(() => done(port));
    });
  });
}

export async function startMlService(): Promise<{ url: string; stop: () => void }> {
  const serviceDir = resolve('../ml-service');
  const port = await freePort();
  const child: ChildProcess = spawn(pythonPath(serviceDir), ['-m', 'app.main'], {
    cwd: serviceDir,
    env: { ...process.env, ML_SERVICE_TOKEN: ML_TOKEN, ML_PORT: String(port), ML_LOG_LEVEL: 'warning' },
    stdio: 'inherit',
  });
  const url = `http://127.0.0.1:${port}`;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    if (child.exitCode !== null) throw new Error('ml-service не запустился');
    try {
      if ((await fetch(`${url}/health`)).ok) return { url, stop: () => child.kill() };
    } catch {
      await new Promise((done) => setTimeout(done, 100));
    }
  }
  child.kill();
  throw new Error('ml-service не ответил за 10 секунд');
}
