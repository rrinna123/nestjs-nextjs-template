import { cn } from "@/lib/utils";

export function Score({ home, away, live }: { home: number | null; away: number | null; live?: boolean }) {
  if (home === null || away === null) {
    return <span className="text-2xl font-semibold text-muted-foreground">—</span>;
  }
  return (
    <span className={cn("text-3xl font-bold tabular-nums", live && "text-danger")}>
      {home} : {away}
    </span>
  );
}