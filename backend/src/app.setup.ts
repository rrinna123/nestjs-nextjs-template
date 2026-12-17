import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import { ApiExceptionFilter } from '@common/http/api-exception.filter.js';
import { validationError } from '@common/http/api-error.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { CSRF_HEADER } from '@modules/auth/csrf.guard.js';

/** Общие настройки приложения: одинаковые для сервера и e2e-тестов. */
export function setupApp(app: INestApplication): AppConfigType {
  const config = app.get<AppConfigType>(appConfig.KEY);
  app.setGlobalPrefix('api/v1');
  app.enableCors({
    origin: config.frontendUrl,
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization', CSRF_HEADER],
  });
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      transform: true,
      whitelist: true,
      forbidNonWhitelisted: true,
      exceptionFactory: validationError,
    }),
  );
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();

  const document = SwaggerModule.createDocument(
    app,
    new DocumentBuilder()
      .setTitle('Football Stats API')
      .setDescription('Все маршруты, кроме отмеченных как публичные, требуют access-токен в заголовке Authorization.')
      .setVersion('1.0')
      .addBearerAuth()
      .addCookieAuth(config.auth.refreshCookieName)
      .build(),
  );
  SwaggerModule.setup('api/docs', app, document, { jsonDocumentUrl: 'api/docs/openapi.json' });
  return config;
}
