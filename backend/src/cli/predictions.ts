import { NestFactory } from '@nestjs/core';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { DEFAULT_MODEL } from '@modules/predictions/model-names.js';
import { ModelVersionsService } from '@modules/predictions/model-versions.service.js';
import { PredictionsService } from '@modules/predictions/predictions.service.js';
import { AppModule } from '../app.module.js';

/**
 * Первичная настройка прогнозов: обучает модель по умолчанию, если активной нет,
 * и считает прогнозы, если их ещё не считали. --refresh пересчитывает прогнозы всегда.
 */
async function main(): Promise<void> {
  loadEnv();
  await assertDatabaseAvailable(appConfig());
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] });
  try {
    const models = app.get(ModelVersionsService);
    const predictions = app.get(PredictionsService);
    const catalog = await models.catalog();
    if (!catalog.available) {
      console.warn(`Прогнозы пропущены: ${catalog.error}`);
      return;
    }
    if (!(await models.findActive())) {
      const created = await models.create({ modelCode: DEFAULT_MODEL, params: {}, activate: true }, null);
      await models.waitForCurrent();
      const version = await models.findOne(created.id);
      if (version.status !== 'ready') throw new Error(`Модель не обучилась: ${version.errorMessage}`);
      const metrics = (version.report as { metrics: Record<string, number> }).metrics;
      console.log(`Модель ${version.modelCode} v${version.version} готова: Brier ${metrics.brier}, точность ${Math.round(metrics.accuracy * 100)}%`);
    }
    const { meta } = await predictions.findRuns({ page: 1, limit: 1 });
    if (meta.total && !process.argv.includes('--refresh')) {
      console.log('Прогнозы уже рассчитаны.');
      return;
    }
    const run = await predictions.generate({}, null);
    await predictions.waitForCurrent();
    const result = await predictions.findRun(run.id);
    console.log(`Прогнозы #${run.id}: ${result.status}, рассчитано ${result.createdCount}, ошибок ${result.errorCount}`);
  } finally {
    await app.close();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
