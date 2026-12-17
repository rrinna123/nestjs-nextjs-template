"use client";

import { useCallback, useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api/client";

interface State<T> {
  path: string | null;
  data?: T;
  error?: ApiError;
}

/** Загружает данные по адресу. path = null откладывает запрос. reload обновляет без мигания. */
export function useApi<T>(path: string | null) {
  const [state, setState] = useState<State<T>>({ path: null });
  const [version, setVersion] = useState(0);

  useEffect(() => {
    if (path === null) return;
    const controller = new AbortController();
    api<T>(path, { signal: controller.signal }).then(
      (data) => {
        if (!controller.signal.aborted) setState({ path, data });
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setState({
          path,
          error: error instanceof ApiError ? error : new ApiError(0, "UNKNOWN", "Не удалось загрузить данные."),
        });
      },
    );
    return () => controller.abort();
  }, [path, version]);

  const reload = useCallback(() => setVersion((value) => value + 1), []);
  const isCurrent = path !== null && state.path === path;
  return {
    data: isCurrent ? state.data : undefined,
    error: isCurrent ? state.error : undefined,
    loading: path !== null && !isCurrent,
    reload,
  };
}
