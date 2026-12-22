import { registerAs, type ConfigType } from '@nestjs/config';

const DEV_SECRET_MARKER = 'change-me';

function text(name: string, fallback?: string): string {
  const value = process.env[name]?.trim() || fallback;
  if (value === undefined) {
    throw new Error(
      `Не задана переменная окружения ${name}. Скопируйте backend/.env.example в backend/.env и заполните её.`,
    );
  }
  return value;
}

function integer(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${name} должно быть целым неотрицательным числом`);
  }
  return value;
}

function flag(name: string, fallback: boolean): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  return raw === 'true' || raw === '1';
}

function jwtSecret(): string {
  const value = text('JWT_ACCESS_SECRET');
  if (value.length < 32 || value.startsWith(DEV_SECRET_MARKER)) {
    throw new Error(
      'JWT_ACCESS_SECRET должен быть случайной строкой не короче 32 символов. ' +
        'Команда npm run setup в корне проекта создаёт его автоматически.',
    );
  }
  return value;
}

function mlToken(): string | null {
  const value = process.env.ML_SERVICE_TOKEN?.trim();
  if (!value) return null;
  if (value.length < 32 || value.startsWith(DEV_SECRET_MARKER)) {
    throw new Error('ML_SERVICE_TOKEN должен быть случайной строкой не короче 32 символов, одинаковой для backend и ml-service.');
  }
  return value;
}

/** Единственное место, где читаются переменные окружения. */
export const appConfig = registerAs('app', () => {
  const isProduction = process.env.NODE_ENV === 'production';
  const transport = text('MAIL_TRANSPORT', 'file');
  if (transport !== 'file' && transport !== 'smtp') {
    throw new Error('MAIL_TRANSPORT должен быть file или smtp');
  }
  return {
    isProduction,
    port: integer('PORT', 3001),
    frontendUrl: new URL(text('FRONTEND_URL', 'http://localhost:3000')).origin,
    database: {
      host: text('DB_HOST', 'localhost'),
      port: integer('DB_PORT', 5432),
      name: text('DB_NAME'),
      user: text('DB_USER'),
      password: text('DB_PASSWORD'),
      ssl: flag('DB_SSL', false),
    },
    auth: {
      registrationEnabled: flag('REGISTRATION_ENABLED', false),
      accessSecret: jwtSecret(),
      accessTtlSeconds: integer('ACCESS_TOKEN_TTL_SECONDS', 900),
      issuer: text('JWT_ISSUER', 'football-stats-api'),
      audience: text('JWT_AUDIENCE', 'football-stats-web'),
      refreshTtlDays: integer('REFRESH_TOKEN_TTL_DAYS', 30),
      refreshShortTtlHours: integer('REFRESH_TOKEN_SHORT_TTL_HOURS', 24),
      refreshReuseGraceSeconds: integer('REFRESH_REUSE_GRACE_SECONDS', 10),
      refreshCookieName: text('REFRESH_COOKIE_NAME', 'fs_refresh'),
      cookieDomain: process.env.COOKIE_DOMAIN?.trim() || undefined,
      emailTokenTtlHours: integer('EMAIL_TOKEN_TTL_HOURS', 24),
      passwordResetTtlMinutes: integer('PASSWORD_RESET_TTL_MINUTES', 30),
      invitationTtlHours: integer('INVITATION_TTL_HOURS', 72),
      resendCooldownSeconds: integer('TOKEN_RESEND_COOLDOWN_SECONDS', 60),
      rateLimitEnabled: flag('RATE_LIMIT_ENABLED', true),
    },
    mail: {
      transport: transport as 'file' | 'smtp',
      from: text('MAIL_FROM', 'Football Stats <no-reply@football.local>'),
      directory: text('MAIL_DIRECTORY', '.mail'),
      smtpHost: transport === 'smtp' ? text('SMTP_HOST') : '',
      smtpPort: integer('SMTP_PORT', 587),
      smtpSecure: flag('SMTP_SECURE', false),
      smtpUser: process.env.SMTP_USER?.trim() || undefined,
      smtpPassword: process.env.SMTP_PASSWORD || undefined,
    },
    ml: {
      url: new URL(text('ML_SERVICE_URL', 'http://127.0.0.1:8001')).origin,
      // Без токена backend работает, а прогнозы отвечают «сервис не настроен».
      token: mlToken(),
      timeoutMs: integer('ML_REQUEST_TIMEOUT_MS', 60_000),
      evaluateTimeoutMs: integer('ML_EVALUATE_TIMEOUT_MS', 600_000),
    },
    openfootball: {
      snapshotDirectory: text('OPENFOOTBALL_SNAPSHOT_DIR', 'data/openfootball-europe'),
      githubRef: text('OPENFOOTBALL_GITHUB_REF', 'master'),
    },
  };
});

export type AppConfigType = ConfigType<typeof appConfig>;
