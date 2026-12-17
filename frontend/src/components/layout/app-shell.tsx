"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/features/auth/auth-provider";
import { useSubmit } from "@/hooks/use-submit";
import { cn } from "@/lib/utils";
import { navItems } from "./nav-items";

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const { user, logout } = useAuth();
  const { pending, error, submit } = useSubmit();
  const items = navItems.filter((item) => !item.adminOnly || user?.role === "admin");

  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-3 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="text-xl font-bold tracking-tight text-primary">
              Football Stats
            </Link>
            <div className="flex min-w-0 items-center gap-3">
              <Link href="/settings" className="truncate text-sm text-muted-foreground hover:text-foreground">
                {user?.displayName ?? user?.email}
              </Link>
              <Button variant="outline" size="sm" loading={pending} onClick={() => void submit(logout)}>
                Выйти
              </Button>
            </div>
          </div>
          {error && <Alert tone="error">{error.message}</Alert>}
          <nav aria-label="Основная навигация" className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1 sm:flex-wrap">
            {items.map((item) => {
              const isActive = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "whitespace-nowrap rounded-lg px-3 py-2 text-sm font-medium transition-colors hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    isActive ? "bg-muted text-foreground" : "text-muted-foreground",
                  )}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">{children}</main>
      <footer className="border-t border-border bg-card px-4 py-4 text-center text-xs text-muted-foreground">
        Football Stats · учебный проект · данные openfootball, CC0
      </footer>
    </div>
  );
}
