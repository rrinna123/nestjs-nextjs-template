"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api/client";

export type FieldErrors = Record<string, string>;

/** Отправка формы: блокирует повторную отправку и раскладывает ошибки сервера по полям. */
export function useSubmit() {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});

  async function submit(task: () => Promise<void>, errors: FieldErrors = {}): Promise<void> {
    if (pending) return;
    setError(null);
    setFieldErrors(errors);
    if (Object.keys(errors).length) return;
    setPending(true);
    try {
      await task();
    } catch (cause) {
      const apiError = cause instanceof ApiError ? cause : new ApiError(0, "UNKNOWN", "Что-то пошло не так. Попробуйте ещё раз.");
      setFieldErrors(Object.fromEntries(apiError.fields.map((item) => [item.field, item.message])));
      setError(apiError);
    } finally {
      setPending(false);
    }
  }

  return { pending, error, fieldErrors, submit };
}
