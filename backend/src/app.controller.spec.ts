import { AppController } from './app.controller.js';
import type { AppService } from './app.service.js';

describe('AppController', () => {
  it('возвращает состояние сервиса', async () => {
    const service = { checkHealth: vi.fn().mockResolvedValue({ status: 'ok', database: 'up' }) };
    const controller = new AppController(service as unknown as AppService);
    await expect(controller.check()).resolves.toEqual({ status: 'ok', database: 'up' });
  });
});
