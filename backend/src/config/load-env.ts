import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';

/** Для команд, которые запускаются без Nest: миграции, создание администратора. */
export function loadEnv(): void {
  if (existsSync('.env')) loadEnvFile('.env');
}
