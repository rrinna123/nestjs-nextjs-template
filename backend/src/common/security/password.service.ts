import { Injectable } from '@nestjs/common';
import argon2 from 'argon2';

/** Argon2id с параметрами из рекомендаций OWASP: 19 МиБ памяти, 2 прохода, 1 поток. */
const OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 19_456,
  timeCost: 2,
  parallelism: 1,
} as const;

@Injectable()
export class PasswordService {
  private dummyHash?: Promise<string>;

  hash(password: string): Promise<string> {
    return argon2.hash(password, OPTIONS);
  }

  /**
   * Если пользователя нет, всё равно проверяется фиктивный хеш. Иначе по времени
   * ответа можно было бы узнать, зарегистрирован ли email.
   */
  async verify(hash: string | null | undefined, password: string): Promise<boolean> {
    if (!hash) {
      this.dummyHash ??= this.hash('dummy-password-for-constant-time');
      await argon2.verify(await this.dummyHash, password);
      return false;
    }
    return argon2.verify(hash, password);
  }
}
