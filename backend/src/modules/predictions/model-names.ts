/** Названия для интерфейса. Каталог с описаниями отдаёт Python-сервис. */
const NAMES: Record<string, string> = { poisson: 'Пуассон', dixon_coles: 'Диксон — Коулз' };

export function modelName(code: string): string {
  return NAMES[code] ?? code;
}

export const DEFAULT_MODEL = 'dixon_coles';
