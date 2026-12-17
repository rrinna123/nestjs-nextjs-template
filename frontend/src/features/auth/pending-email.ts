"use client";

import { useSyncExternalStore } from "react";

const KEY = "football-stats:pending-email";

/** Переносит email между шагами регистрации, чтобы не вводить его второй раз и не писать в адрес страницы. */
export function rememberPendingEmail(email: string): void {
  try {
    sessionStorage.setItem(KEY, email.trim());
  } catch {
    // Хранилище может быть запрещено: тогда пользователь просто введёт адрес сам.
  }
}

function read(): string {
  try {
    return sessionStorage.getItem(KEY) ?? "";
  } catch {
    return "";
  }
}

export function usePendingEmail(): string {
  return useSyncExternalStore(() => () => undefined, read, () => "");
}
