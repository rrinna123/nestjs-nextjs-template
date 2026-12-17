"use client";

import { useEffect, useSyncExternalStore } from "react";

let captured: { path: string; token: string } | null = null;

function readToken(): string | null {
  const token = /^#token=([\w-]+)$/.exec(window.location.hash)?.[1];
  if (token) captured = { path: window.location.pathname, token };
  return captured?.path === window.location.pathname ? captured.token : null;
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/**
 * Достаёт одноразовый токен из адреса (#token=...) и сразу убирает его из строки и истории.
 * undefined — страница ещё загружается, null — токена в ссылке нет.
 */
export function useLinkToken(): string | null | undefined {
  const token = useSyncExternalStore<string | null | undefined>(subscribe, readToken, () => undefined);
  useEffect(() => {
    if (token && window.location.hash) {
      window.history.replaceState(window.history.state, "", window.location.pathname + window.location.search);
    }
  }, [token]);
  return token;
}
