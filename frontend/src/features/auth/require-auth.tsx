"use client";

import { usePathname, useRouter } from "next/navigation";
import { type ReactNode, useEffect } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { useAuth } from "./auth-provider";

/**
 * Не показывает закрытые страницы без входа. Это удобство интерфейса:
 * сами данные защищает backend, который проверяет каждый запрос.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { status, retry } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (status !== "anonymous") return;
    const next = `${pathname}${window.location.search}`;
    router.replace(next === "/" ? "/login" : `/login?next=${encodeURIComponent(next)}`);
  }, [status, pathname, router]);

  if (status === "authenticated") return children;
  return (
    <main className="mx-auto w-full max-w-xl px-4 py-16">
      {status === "unavailable" ? (
        <ErrorState title="Сервер недоступен" description="Проверьте, что backend запущен, и попробуйте ещё раз." onRetry={retry} />
      ) : (
        <LoadingState label="Проверяем вход..." />
      )}
    </main>
  );
}

export function RequireAdmin({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "admin") return children;
  return <EmptyState title="Недостаточно прав" description="Этот раздел доступен только администратору." />;
}
