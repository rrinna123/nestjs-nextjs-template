import Link from "next/link";
import type { ReactNode } from "react";
import { navItems } from "./nav-items";

export function AppShell({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between gap-4">
            <Link href="/" className="text-xl font-bold tracking-tight text-primary">
              Football Stats
            </Link>
            <span className="hidden text-xs text-muted-foreground sm:inline">
              Футбольная статистика и аналитика
            </span>
          </div>
          <nav aria-label="Основная навигация" className="flex flex-wrap gap-2">
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6 lg:px-8">
        {children}
      </main>
      <footer className="border-t border-border bg-card px-4 py-4 text-center text-xs text-muted-foreground">
        Football Stats · учебный проект
      </footer>
    </div>
  );
}
