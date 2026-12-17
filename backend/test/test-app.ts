import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import pg from 'pg';
import type { App } from 'supertest/types.js';
import { DataSource } from 'typeorm';
import { loadEnv } from '@config/load-env.js';

export interface TestApp {
  app: INestApplication<App>;
  db: DataSource;
  /** Ждёт письмо нужного типа и достаёт из него токен. */
  readMailToken(page: string): Promise<string>;
  countMails(): Promise<number>;
  close(): Promise<void>;
}

/** Поднимает приложение на отдельной базе <DB_NAME>_test. Рабочие данные не затрагиваются. */
export async function createTestApp(env: Record<string, string> = {}): Promise<TestApp> {
  loadEnv();
  const name = `${(process.env.DB_NAME ?? 'football_stats').replace(/_test$/, '')}_test`;
  const mailDirectory = await mkdtemp(join(tmpdir(), 'football-mail-'));
  Object.assign(process.env, {
    NODE_ENV: 'test',
    DB_NAME: name,
    JWT_ACCESS_SECRET: 'test-secret-that-is-long-enough-for-hs256-signing',
    FRONTEND_URL: 'http://localhost:3000',
    MAIL_TRANSPORT: 'file',
    MAIL_DIRECTORY: mailDirectory,
    REGISTRATION_ENABLED: 'true',
    RATE_LIMIT_ENABLED: 'false',
    REFRESH_REUSE_GRACE_SECONDS: '0',
    TOKEN_RESEND_COOLDOWN_SECONDS: '0',
    ...env,
  });
  await recreateDatabase(name);

  const { appConfig } = await import('@config/app.config.js');
  const { createDataSourceOptions } = await import('@database/data-source-options.js');
  const migrator = await new DataSource(createDataSourceOptions(appConfig())).initialize();
  await migrator.runMigrations();
  await migrator.destroy();

  const { AppModule } = await import('../src/app.module.js');
  const { setupApp } = await import('../src/app.setup.js');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = module.createNestApplication<INestApplication<App>>({ logger: ['error'] });
  setupApp(app);
  await app.init();

  return {
    app,
    db: app.get(DataSource),
    async readMailToken(page) {
      for (let attempt = 0; attempt < 50; attempt += 1) {
        const file = (await readdir(mailDirectory)).sort().reverse().find((item) => item.includes(`_${page}`));
        const token = file && /#token=([\w-]+)/.exec(await readFile(join(mailDirectory, file), 'utf8'))?.[1];
        if (file && token) {
          await rm(join(mailDirectory, file));
          return token;
        }
        await new Promise((resolve) => setTimeout(resolve, 50));
      }
      throw new Error(`Письмо ${page} не пришло`);
    },
    countMails: async () => (await readdir(mailDirectory)).length,
    async close() {
      await app.close();
      await rm(mailDirectory, { recursive: true, force: true });
    },
  };
}

async function recreateDatabase(name: string): Promise<void> {
  const client = new pg.Client({
    host: process.env.DB_HOST, port: Number(process.env.DB_PORT), user: process.env.DB_USER,
    password: process.env.DB_PASSWORD, database: 'postgres',
  });
  await client.connect();
  await client.query(`DROP DATABASE IF EXISTS ${client.escapeIdentifier(name)} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${client.escapeIdentifier(name)}`);
  await client.end();
}
