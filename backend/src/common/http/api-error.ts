import { HttpException, HttpStatus, type ValidationError } from '@nestjs/common';

export interface FieldError {
  field: string;
  message: string;
}

/** Ошибка с машинным кодом: frontend выбирает поведение по code, а не по тексту. */
export class ApiError extends HttpException {
  constructor(
    status: HttpStatus,
    readonly code: string,
    message: string,
    readonly fields?: FieldError[],
  ) {
    super({ code, message, fields }, status);
  }
}

export function validationError(errors: ValidationError[]): ApiError {
  const fields = errors.flatMap((error) => flatten(error));
  return new ApiError(
    HttpStatus.BAD_REQUEST,
    'VALIDATION_ERROR',
    'Проверьте заполнение полей',
    fields,
  );
}

function flatten(error: ValidationError, prefix = ''): FieldError[] {
  const field = prefix + error.property;
  const own = Object.values(error.constraints ?? {}).slice(0, 1);
  return [
    ...own.map((message) => ({ field, message })),
    ...(error.children ?? []).flatMap((child) => flatten(child, `${field}.`)),
  ];
}
