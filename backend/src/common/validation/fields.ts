import { applyDecorators } from '@nestjs/common';
import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsString, Length, Matches, MaxLength } from 'class-validator';

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function EmailField() {
  return applyDecorators(
    ApiProperty({ example: 'user@example.com', maxLength: 255 }),
    Transform(({ value }) => (typeof value === 'string' ? normalizeEmail(value) : value)),
    MaxLength(255, { message: 'Email слишком длинный' }),
    IsEmail({}, { message: 'Введите корректный email' }),
  );
}

/** Требования к новому паролю. Те же правила показывает frontend. */
export function NewPasswordField() {
  return applyDecorators(
    ApiProperty({ minLength: 10, maxLength: 128, description: 'Буквы и цифры, от 10 символов' }),
    Matches(/^(?=.*\p{L})(?=.*\d).*$/su, { message: 'Добавьте в пароль хотя бы одну букву и одну цифру' }),
    Length(10, 128, { message: 'Пароль должен быть от 10 до 128 символов' }),
    IsString({ message: 'Введите пароль' }),
  );
}

export function DisplayNameField() {
  return applyDecorators(
    ApiProperty({ example: 'Катерина', minLength: 2, maxLength: 100 }),
    Transform(({ value }) => (typeof value === 'string' ? value.trim() : value)),
    Length(2, 100, { message: 'Имя должно быть от 2 до 100 символов' }),
    IsString({ message: 'Введите имя' }),
  );
}

export function OneTimeTokenField() {
  return applyDecorators(
    ApiProperty({ description: 'Одноразовый токен из письма' }),
    Matches(/^[\w-]{43}$/, { message: 'Ссылка повреждена или скопирована не полностью' }),
  );
}
