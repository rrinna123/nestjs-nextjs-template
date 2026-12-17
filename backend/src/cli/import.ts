import { NestFactory } from '@nestjs/core';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { ImportsService } from '@modules/imports/imports.service.js';
import { AppModule } from '../app.module.js';

/** Импорт из терминала. --github берёт свежие файлы, --if-empty пропускает уже заполненную базу. */
async function main(): Promise<void> {
  loadEnv();
  await assertDatabaseAvailable(appConfig());
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const imports = app.get(ImportsService);
    if (process.argv.includes('--if-empty')) {
      const { meta } = await imports.findAll({ page: 1, limit: 1, status: 'completed' });
      if (meta.total) {
        console.log('Данные уже импортированы.');
        return;
      }
    }
    const { id } = await imports.start({ origin: process.argv.includes('--github') ? 'github' : 'snapshot' }, null);
    await imports.waitForCurrent();
    const job = await imports.findOne(id);
    console.log(
      `Импорт #${id}: ${job.status}. Всего ${job.totalCount}, добавлено ${job.createdCount}, ` +
        `обновлено ${job.updatedCount}, без изменений ${job.skippedCount}, ошибок ${job.errorCount}`,
    );
    if (job.status === 'failed') process.exitCode = 1;
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
