import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { NestFactory } from '@nestjs/core';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { HistoryService } from '@modules/predictions/history.service.js';
import { AppModule } from '../app.module.js';

/** Выгружает подготовленную выборку в ml-service/data/matches.csv для проверки модели без NestJS. */
async function main(): Promise<void> {
  loadEnv();
  await assertDatabaseAvailable(appConfig());
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error'] });
  try {
    const rows = await app.get(HistoryService).load();
    const columns = ['id', 'competitionId', 'date', 'homeTeamId', 'awayTeamId', 'homeGoals', 'awayGoals'] as const;
    const csv = [columns.join(','), ...rows.map((row) => columns.map((key) => row[key]).join(','))].join('\n');
    const file = resolve(process.argv[2] ?? '../ml-service/data/matches.csv');
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, `${csv}\n`, 'utf8');
    console.log(`Выгружено матчей: ${rows.length} → ${file}`);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
