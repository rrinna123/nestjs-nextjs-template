import type { Request } from 'express';

/**
 * Сведения о запросе для списка сессий и журнала.
 * IP намеренно не собирается: политика его хранения в проекте не определена.
 */
export interface RequestMeta {
  userAgent: string | null;
}

export function getRequestMeta(request: Request): RequestMeta {
  return { userAgent: request.get('user-agent')?.slice(0, 300) ?? null };
}
