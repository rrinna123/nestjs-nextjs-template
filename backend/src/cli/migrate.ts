import { DataSource } from 'typeorm';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { createDataSourceOptions } from '@database/data-source-options.js';

async function main(): Promise<void> {
  loadEnv();
  const config = appConfig();
  await assertDatabaseAvailable(config);
  const dataSource = await new DataSource(createDataSourceOptions(config)).initialize();
  try {
    if (process.argv.includes('--revert')) {
      await dataSource.undoLastMigration();
      console.log('Последняя миграция отменена.');
      return;
    }
    const applied = await dataSource.runMigrations();
    console.log(
      applied.length
        ? `Применены миграции: ${applied.map((item) => item.name).join(', ')}`
        : 'Новых миграций нет, схема актуальна.',
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
