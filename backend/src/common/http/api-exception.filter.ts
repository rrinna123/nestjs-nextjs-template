import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { ApiError } from './api-error.js';

const DEFAULTS: Record<number, [code: string, message: string]> = {
  400: ['BAD_REQUEST', 'Неверные данные запроса'],
  401: ['UNAUTHORIZED', 'Требуется вход в систему'],
  403: ['FORBIDDEN', 'Недостаточно прав'],
  404: ['NOT_FOUND', 'Запись не найдена'],
  409: ['CONFLICT', 'Конфликт данных'],
  413: ['PAYLOAD_TOO_LARGE', 'Слишком большой запрос'],
  429: ['TOO_MANY_REQUESTS', 'Слишком много запросов. Подождите немного и попробуйте снова'],
  503: ['SERVICE_UNAVAILABLE', 'Сервис временно недоступен'],
};

/** Приводит все ошибки API к одному формату и не выдаёт наружу стек и детали базы. */
@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const response = http.getResponse<Response>();
    const request = http.getRequest<Request>();
    const statusCode =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let [code, message] = DEFAULTS[statusCode] ?? [
      'INTERNAL_ERROR',
      'Внутренняя ошибка сервера',
    ];
    let fields: ApiError['fields'];
    if (exception instanceof ApiError) {
      ({ code, message, fields } = exception);
    }
    if (statusCode >= 500) {
      // Путь без query-строки: в ней могли бы оказаться чувствительные значения.
      this.logger.error(
        `${request.method} ${request.path}`,
        exception instanceof Error ? exception.stack : String(exception),
      );
    }
    if (response.headersSent) return;
    response.status(statusCode).json({
      statusCode,
      code,
      message,
      ...(fields ? { fields } : {}),
      path: request.path,
      timestamp: new Date().toISOString(),
    });
  }
}
