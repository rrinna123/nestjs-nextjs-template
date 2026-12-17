import { StatCompare } from "@/components/sport/stat-block";
import { Card } from "@/components/ui/card";
import type { MatchInfo, MatchStats, Metric, Sample } from "@/lib/api/types";
import { formatDate } from "@/lib/format";

const PERIOD_LABELS: Record<string, string> = {
  wins: "Победы",
  goalsFor: "Забито",
  goalsAgainst: "Пропущено",
  goalsForAvg: "Забито в среднем",
  goalsAgainstAvg: "Пропущено в среднем",
  cleanSheets: "Матчи без пропущенных",
  firstHalfGoalsFor: "Голы в 1-м тайме",
  secondHalfGoalsFor: "Голы во 2-м тайме",
};

const MATCH_LABELS: Record<string, string> = {
  goals: "Голы",
  firstHalfGoals: "Голы в 1-м тайме",
  secondHalfGoals: "Голы во 2-м тайме",
  possessionPct: "Владение мячом, %",
  shots: "Удары",
  shotsOnTarget: "Удары в створ",
  corners: "Угловые",
  yellowCards: "Жёлтые карточки",
  redCards: "Красные карточки",
};

export function ComparisonSection({ match, stats: { period } }: { match: MatchInfo; stats: MatchStats }) {
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Сравнение за период</h2>
      <MetricsCard match={match} metrics={period.metrics} labels={PERIOD_LABELS}>
        <p>{match.homeTeam.name}: {describeSample(period.homeSample)}</p>
        <p>{match.awayTeam.name}: {describeSample(period.awaySample)}</p>
      </MetricsCard>
    </section>
  );
}

export function MatchStatsSection({ match, stats }: { match: MatchInfo; stats: MatchStats }) {
  const missing = stats.match.filter((item) => item.home === null && item.away === null).length;
  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Статистика матча</h2>
      <MetricsCard match={match} metrics={stats.match} labels={MATCH_LABELS}>
        <p>Только этот матч, {formatDate(match.matchDate)}</p>
        {missing > 0 && (
          <p>
            {match.status === "finished"
              ? "Источник содержит только счёт. Владение, удары, угловые и карточки появятся, когда подключат следующий источник."
              : "Матч без результата, поэтому статистики пока нет."}
          </p>
        )}
      </MetricsCard>
    </section>
  );
}

function MetricsCard({ match, metrics, labels, children }: { match: MatchInfo; metrics: Metric[]; labels: Record<string, string>; children: React.ReactNode }) {
  return (
    <Card className="gap-4 p-4">
      <div className="flex justify-between gap-4 text-sm font-medium">
        <span className="flex items-center gap-2"><i className="h-3 w-3 shrink-0 rounded-sm bg-chart-home" aria-hidden />{match.homeTeam.name}</span>
        <span className="flex items-center gap-2 text-right">{match.awayTeam.name}<i className="h-3 w-3 shrink-0 rounded-sm bg-chart-away" aria-hidden /></span>
      </div>
      {metrics.map((item) => <StatCompare key={item.key} label={labels[item.key] ?? item.key} home={item.home} away={item.away} />)}
      <div className="border-t pt-3 text-xs leading-5 text-muted-foreground">{children}</div>
    </Card>
  );
}

function describeSample({ matches, dateFrom, dateTo, matchesWithHalfTime }: Sample): string {
  if (!matches || !dateFrom || !dateTo) return "нет данных";
  const halfTime = matchesWithHalfTime < matches ? `, счёт по таймам известен в ${matchesWithHalfTime}` : "";
  return `матчей ${matches}, ${formatDate(dateFrom)} — ${formatDate(dateTo)}${halfTime}`;
}
