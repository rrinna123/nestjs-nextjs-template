import { createHash, randomBytes } from 'node:crypto';

/** 256 бит случайности: подобрать такой токен нельзя, поэтому для хранения хватает SHA-256. */
export function generateOpaqueToken(): string {
  return randomBytes(32).toString('base64url');
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}
