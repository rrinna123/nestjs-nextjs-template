import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { appConfig } from '@config/app.config.js';
import { loadEnv } from '@config/load-env.js';
import { assertDatabaseAvailable } from '@database/check-connection.js';
import { AppModule } from './app.module.js';
import { setupApp } from './app.setup.js';

async function bootstrap(): Promise<void> {
  loadEnv();
  await assertDatabaseAvailable(appConfig());
  const app = await NestFactory.create(AppModule);
  const { port } = setupApp(app);
  await app.listen(port);
  new Logger('Bootstrap').log(`API: http://localhost:${port}/api/v1, документация: http://localhost:${port}/api/docs`);
}

bootstrap().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
