import Link from "next/link";
import { EmptyState } from "@/components/layout/state-views";
import { ResultRow } from "@/components/sport/result-row";
import { Card } from "@/components/ui/card";
import type { HeadToHead, MatchInfo } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { toMatchCard } from "./to-card";

export function HeadToHeadSection({ match, data }: { match: MatchInfo; data: HeadToHead }) {
  const parts = [
    { label: match.homeTeam.name, value: data.homeTeamWins, className: "bg-chart-home" },
    { label: "Ничьи", value: data.draws, className: "bg-muted-foreground/50" },
    { label: match.awayTeam.name, value: data.awayTeamWins, className: "bg-chart-away" },
  ];
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Очные встречи</h2>
      {data.total === 0 ? (
        <EmptyState description="В базе нет прошлых матчей между этими командами." />
      ) : (
        <div className="grid gap-4 lg:grid-cols-[1fr_2fr]">
          <Card className="gap-4 p-4">
            <p className="text-sm text-muted-foreground">Всего встреч в базе: {data.total}</p>
            <div className="flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden>
              {parts.filter((item) => item.value > 0).map((item) => (
                <div key={item.label} className={item.className} style={{ flexGrow: item.value }} />
              ))}
            </div>
            <dl className="space-y-2 text-sm">
              {parts.map((item) => (
                <div key={item.label} className="flex items-center gap-2">
                  <i className={`h-3 w-3 shrink-0 rounded-sm ${item.className}`} aria-hidden />
                  <dt className="flex-1">{item.label}</dt>
                  <dd className="font-semibold tabular-nums">{item.value}</dd>
                </div>
              ))}
            </dl>
          </Card>
          <ul className="space-y-3">
            {data.items.map((item) => (
              <li key={item.id}>
                <Link href={`/matches/${item.id}`} className="block space-y-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="text-xs text-muted-foreground">{formatDate(item.matchDate)}, {item.competition.name}</span>
                  <ResultRow match={toMatchCard(item)} />
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
