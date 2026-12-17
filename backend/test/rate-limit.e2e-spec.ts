import request from 'supertest';
import { createTestApp, type TestApp } from './test-app.js';

let ctx: TestApp;
beforeAll(async () => {
  ctx = await createTestApp({ RATE_LIMIT_ENABLED: 'true', REGISTRATION_ENABLED: 'false' });
}, 60_000);
afterAll(() => ctx.close());

it('после 10 попыток входа за минуту отвечает 429', async () => {
  const attempt = () => request(ctx.app.getHttpServer()).post('/api/v1/auth/login').send({ email: 'a@b.co', password: 'x' });
  for (let i = 0; i < 10; i += 1) await attempt().expect(401);
  expect((await attempt().expect(429)).body.code).toBe('TOO_MANY_REQUESTS');
});

it('закрытая регистрация отвечает 403', async () => {
  const body = { displayName: 'Тест', email: 'a@b.co', password: 'long-password-1', acceptTerms: true };
  const response = await request(ctx.app.getHttpServer()).post('/api/v1/auth/register').send(body).expect(403);
  expect(response.body.code).toBe('REGISTRATION_DISABLED');
});
