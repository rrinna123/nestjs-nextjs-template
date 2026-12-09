import { Card } from "@/components/ui/card";

export function StatBlock({ label, value, hint }: { label: string; value: string | number; hint?: string }) {
  return (
    <Card className="p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 text-3xl font-bold tabular-nums">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
    </Card>
  );
}

/** Сравнение двух команд (владение, удары и т.п.) */
export function StatCompare({ label, home, away }: { label: string; home: number; away: number }) {
  const total = home + away || 1;
  return (
    <div>
      <div className="mb-1 flex justify-between text-sm tabular-nums">
        <span className="font-semibold">{home}</span>
        <span className="text-muted-foreground">{label}</span>
        <span className="font-semibold">{away}</span>
      </div>
      <div className="flex h-2 overflow-hidden rounded-full bg-muted">
        <div className="bg-primary" style={{ width: `${(home / total) * 100}%` }} />
        <div className="bg-accent" style={{ width: `${(away / total) * 100}%` }} />
      </div>
    </div>
  );
}