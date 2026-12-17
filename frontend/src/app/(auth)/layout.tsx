import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-2">
      <main className="flex flex-col px-4 py-6 sm:px-10">
        <Link href="/" className="w-fit text-xl font-bold tracking-tight text-primary">
          Football Stats
        </Link>
        <div className="flex flex-1 items-center justify-center py-10">{children}</div>
      </main>
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:block">
        <svg viewBox="0 0 600 900" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" fill="none" stroke="currentColor" strokeOpacity="0.25" strokeWidth="3" aria-hidden>
          <rect x="40" y="40" width="520" height="820" />
          <path d="M40 450h520M170 40v130h260V40M170 860V730h260v130M240 40v50h120V40M240 860v-50h120v50" />
          <circle cx="300" cy="450" r="85" />
          <path d="M235 170a75 75 0 0 0 130 0M235 730a75 75 0 0 1 130 0" />
        </svg>
        <p className="absolute left-1/2 top-[23%] w-full max-w-sm -translate-x-1/2 px-4 text-center text-2xl font-semibold leading-snug">
          Матчи, форма команд и очные встречи. Только факты из базы.
        </p>
      </aside>
    </div>
  );
}
