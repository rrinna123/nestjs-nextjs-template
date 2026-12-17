const CSRF_HEADERS = { "X-Requested-With": "football-stats" };

function apiBaseUrl(): string {
  const root = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001/api").replace(/\/+$/, "");
  return root.endsWith("/v1") ? root : `${root}/v1`;
}

export interface AuthUser {
  id: string;
  email: string;
  displayName: string | null;
  role: "admin" | "user";
  status: "pending" | "active" | "blocked";
  createdAt: string;
}

interface AuthResponse {
  accessToken: string;
  expiresIn: number;
  user: AuthUser;
}

export class ApiError extends Error {
  constructor(
    /** 0 — сервер не ответил. */
    readonly status: number,
    readonly code: string,
    message: string,
    readonly fields: { field: string; message: string }[] = [],
  ) {
    super(message);
  }
}

/** Access-токен живёт только в памяти вкладки: localStorage доступен любому скрипту страницы. */
let accessToken: string | null = null;
let refreshing: Promise<AuthUser> | null = null;
let onSessionLost: () => void = () => undefined;

export function setSessionLostHandler(handler: () => void): void {
  onSessionLost = handler;
}

interface RequestOptions {
  method?: "GET" | "POST" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
}

async function send<T>(path: string, { method = "GET", body, signal }: RequestOptions, headers: Record<string, string>): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${apiBaseUrl()}${path}`, {
      method,
      signal,
      credentials: "include",
      cache: "no-store",
      headers: { ...(body === undefined ? {} : { "Content-Type": "application/json" }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if (signal?.aborted) throw error;
    throw new ApiError(0, "NETWORK", "Сервер недоступен. Проверьте соединение и попробуйте ещё раз.");
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const error = (data ?? {}) as { code?: string; message?: string; fields?: ApiError["fields"] };
    throw new ApiError(response.status, error.code ?? "UNKNOWN", error.message ?? "Не удалось выполнить запрос.", error.fields);
  }
  return data as T;
}

/** Запрос к публичному маршруту авторизации. */
export function publicRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  return send<T>(path, options, {});
}

/** Запрос от имени пользователя. При истёкшем токене один раз обновляет его и повторяет запрос. */
export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  if (!accessToken) await refreshSession();
  const usedToken = accessToken;
  try {
    return await send<T>(path, options, { Authorization: `Bearer ${usedToken}` });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    if (accessToken === usedToken) await refreshSession();
    return send<T>(path, options, { Authorization: `Bearer ${accessToken}` });
  }
}

export async function login(body: { email: string; password: string; rememberMe: boolean }): Promise<AuthUser> {
  const response = await send<AuthResponse>("/auth/login", { method: "POST", body }, {});
  accessToken = response.accessToken;
  return response.user;
}

/**
 * Refresh-токен одноразовый, поэтому обновление всегда одно: в пределах вкладки — общий промис,
 * между вкладками — Web Locks.
 */
export function refreshSession(): Promise<AuthUser> {
  refreshing ??= withTabLock(async () => {
    const response = await send<AuthResponse>("/auth/refresh", { method: "POST" }, CSRF_HEADERS);
    accessToken = response.accessToken;
    return response.user;
  })
    .catch((error: unknown) => {
      if (error instanceof ApiError && error.status === 401) {
        accessToken = null;
        onSessionLost();
      }
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

export async function logout(): Promise<void> {
  await send<void>("/auth/logout", { method: "POST" }, CSRF_HEADERS);
  accessToken = null;
}

export async function logoutEverywhere(): Promise<void> {
  await api<void>("/auth/logout-all", { method: "POST" });
  accessToken = null;
}

function withTabLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator === "undefined" || !navigator.locks) return task();
  return navigator.locks.request("football-stats-refresh", task) as Promise<T>;
}
