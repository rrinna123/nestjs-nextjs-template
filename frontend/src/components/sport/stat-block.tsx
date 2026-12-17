import { Card } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { cn } from "@/lib/utils";

export function StatBlock({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="gap-0 p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/** Сравнение двух команд (владение, удары и т.п.). null — данных нет, полоса не рисуется. */
export function StatCompare({ label, home, away }: { label: string; home: number | null; away: number | null }) {
  const total = (home ?? 0) + (away ?? 0);
  const hasBar = home !== null && away !== null && total > 0;
  return (
    <div>
      <div className="mb-1 grid grid-cols-[1fr_auto_1fr] items-baseline gap-2 text-sm tabular-nums">
        <StatValue value={home} />
        <span className="text-center text-muted-foreground">{label}</span>
        <StatValue value={away} className="text-right" />
      </div>
      <div className="flex h-2 gap-0.5 overflow-hidden rounded-full bg-muted" aria-hidden>
        {hasBar && (
          <>
            <div className="bg-chart-home" style={{ width: `${(home / total) * 100}%` }} />
            <div className="bg-chart-away" style={{ width: `${(away / total) * 100}%` }} />
          </>
        )}
      </div>
    </div>
  );
}

function StatValue({ value, className }: { value: number | null; className?: string }) {
  return value === null ? (
    <span className={cn("text-xs text-muted-foreground", className)}>Нет данных</span>
  ) : (
    <span className={cn("font-semibold", className)}>{formatNumber(value)}</span>
  );
}
