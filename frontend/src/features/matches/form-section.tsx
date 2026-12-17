import Link from "next/link";
import { Card } from "@/components/ui/card";
import type { FormMatch, MatchForm, MatchInfo } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { cn } from "@/lib/utils";
import { OUTCOMES } from "./outcome";

export function FormSection({ match, form }: { match: MatchInfo; form: MatchForm }) {
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <TeamForm name={match.homeTeam.name} items={form.home} limit={form.limit} />
      <TeamForm name={match.awayTeam.name} items={form.away} limit={form.limit} />
    </div>
  );
}

function TeamForm({ name, items, limit }: { name: string; items: FormMatch[]; limit: number }) {
  return (
    <Card className="gap-0 p-4">
      <h3 className="text-lg font-semibold">{name}</h3>
      {items.length < limit && (
        <p className="text-xs text-muted-foreground">
          {items.length ? `В базе найдено матчей: ${items.length}` : "Нет данных о прошлых матчах"}
        </p>
      )}
      <ul className="mt-2 divide-y">
        {items.map((item) => {
          const outcome = OUTCOMES[item.outcome];
          return (
            <li key={item.matchId}>
              <Link
                href={`/matches/${item.matchId}`}
                className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-3 rounded-md py-2 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <span title={outcome.label} className={cn("flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold", outcome.className)}>
                  <span aria-hidden>{outcome.letter}</span>
                  <span className="sr-only">{outcome.label}</span>
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-medium">{item.opponent.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {formatDate(item.matchDate, { day: "numeric", month: "short", year: "numeric" })}, {item.isHome ? "дома" : "в гостях"}
                    {item.isAwarded && ", технический результат"}
                  </span>
                </span>
                <span className="text-base font-bold tabular-nums">{item.goalsFor} : {item.goalsAgainst}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
