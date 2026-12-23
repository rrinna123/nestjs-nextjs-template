"use client";

import Link from "next/link";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { MatchCard } from "@/components/sport/match-card";
import { StatBlock } from "@/components/sport/stat-block";
import { TeamCrest } from "@/components/sport/team-crest";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { OUTCOMES } from "@/features/matches/outcome";
import { toMatchCard } from "@/features/matches/to-card";
import { useApi } from "@/hooks/use-api";
import type { TeamDetails, TeamSummary } from "@/lib/api/types";
import { formatDate, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export function TeamView({ id }: { id: string }) {
  const isValidId = /^[1-9]\d{0,9}$/.test(id);
  const { data, error, reload } = useApi<TeamDetails>(isValidId ? `/teams/${id}` : null);

  if (!isValidId || error?.status === 404 || error?.status === 400) {
    return (
      <div className="space-y-4">
        <EmptyState title="Команда не найдена" description="Возможно, ссылка устарела или в ней ошибка." />
        <p className="text-center"><Link href="/teams" className="text-sm font-medium text-primary hover:underline">Все команды</Link></p>
      </div>
    );
  }
  if (error) return <ErrorState description={error.message} onRetry={reload} />;
  if (!data) return <LoadingState label="Загружаем команду..." />;

  const { overall } = data;
  const current = data.seasons[0];
  return (
    <div className="space-y-8">
      <div>
        <Link href="/teams" className="mb-4 inline-block text-sm font-medium text-primary hover:underline">← Все команды</Link>
        <Card className="flex-row items-center gap-4 p-5 sm:p-6">
          <TeamCrest team={data} size="lg" />
          <div className="min-w-0">
            <h1 className="text-2xl font-bold sm:text-3xl">{data.name}</h1>
            <p className="text-sm text-muted-foreground">
              {data.country}
              {current && ` · ${current.competition.name}, ${current.season.name}`}
              {current?.position && ` · ${current.position} место из ${current.teamsCount}`}
            </p>
          </div>
        </Card>
      </div>

      {overall.played === 0 ? (
        <EmptyState title="Сыгранных матчей нет" description="Статистика появится после первого сыгранного матча." />
      ) : (
        <>
          <section aria-label="Основные показатели" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatBlock label="Матчей" value={overall.played} hint={`${overall.won} В · ${overall.drawn} Н · ${overall.lost} П`} />
            <StatBlock label="Очки за игру" value={formatNumber(overall.pointsPerGame ?? 0)} hint={`Побед ${formatPercent(overall.won / overall.played)}`} />
            <StatBlock label="Забито за матч" value={formatNumber(overall.goalsForAvg ?? 0)} hint={`Всего ${overall.goalsFor}`} />
            <StatBlock label="Пропущено за матч" value={formatNumber(overall.goalsAgainstAvg ?? 0)} hint={`На ноль: ${overall.cleanSheets}`} />
          </section>

          <section className="space-y-4">
            <h2 className="text-xl font-semibold">Дома и в гостях</h2>
            <VenueTable home={data.home} away={data.away} overall={overall} />
            <p className="text-xs text-muted-foreground">Все сыгранные матчи команды в базе, включая технические результаты.</p>
          </section>

          <div className="grid gap-8 lg:grid-cols-2">
            <section className="space-y-4">
              <h2 className="text-xl font-semibold">Последние матчи</h2>
              <Card className="gap-0 p-2">
                <ul className="divide-y">
                  {data.recent.map((item) => {
                    const outcome = OUTCOMES[item.outcome];
                    return (
                      <li key={item.matchId}>
                        <Link
                          href={`/matches/${item.matchId}`}
                          className="grid grid-cols-[1.75rem_1fr_auto] items-center gap-3 rounded-md p-2 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        >
                          <span title={outcome.label} className={cn("flex h-7 w-7 items-center justify-center rounded-md text-xs font-bold", outcome.className)}>
                            <span aria-hidden>{outcome.letter}</span>
                            <span className="sr-only">{outcome.label}</span>
                          </span>
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-medium">{item.opponent.name}</span>
                            <span className="block text-xs text-muted-foreground">
                              {formatDate(item.matchDate, { day: "numeric", month: "short", year: "numeric" })}, {item.isHome ? "дома" : "в гостях"}
                            </span>
                          </span>
                          <span className="font-bold tabular-nums">{item.goalsFor} : {item.goalsAgainst}</span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </Card>
            </section>
            <section className="space-y-4">
              <h2 className="text-xl font-semibold">По сезонам</h2>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Сезон</TableHead>
                      <TableHead className="text-center">Место</TableHead>
                      <TableHead className="text-center">И</TableHead>
                      <TableHead className="text-center">Мячи</TableHead>
                      <TableHead className="text-center font-bold">О</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.seasons.map((item) => (
                      <TableRow key={`${item.competition.id}-${item.season.id}`}>
                        <TableCell>
                          <span className="block font-medium">{item.season.name}</span>
                          <span className="text-xs text-muted-foreground">{item.competition.name}</span>
                        </TableCell>
                        <TableCell className="text-center tabular-nums">{item.position ? `${item.position} из ${item.teamsCount}` : "—"}</TableCell>
                        <TableCell className="text-center tabular-nums">{item.played}</TableCell>
                        <TableCell className="text-center tabular-nums">{item.goalsFor}:{item.goalsAgainst}</TableCell>
                        <TableCell className="text-center font-bold tabular-nums">{item.points}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <p className="text-xs text-muted-foreground">Место — по сыгранным матчам. Если сезон идёт, оно может измениться.</p>
            </section>
          </div>
        </>
      )}

      <section className="space-y-4">
        <h2 className="text-xl font-semibold">Ближайшие матчи</h2>
        {data.upcoming.length === 0 ? (
          <EmptyState description="Запланированных матчей в базе нет." />
        ) : (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {data.upcoming.map((match) => <MatchCard key={match.id} match={toMatchCard(match)} href={`/matches/${match.id}`} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function VenueTable({ home, away, overall }: { home: TeamSummary; away: TeamSummary; overall: TeamSummary }) {
  const rows: { label: string; value: (s: TeamSummary) => string }[] = [
    { label: "Матчей", value: (s) => String(s.played) },
    { label: "Победы / ничьи / поражения", value: (s) => `${s.won} / ${s.drawn} / ${s.lost}` },
    { label: "Очки за игру", value: (s) => (s.pointsPerGame === null ? "—" : formatNumber(s.pointsPerGame)) },
    { label: "Забито за матч", value: (s) => (s.goalsForAvg === null ? "—" : formatNumber(s.goalsForAvg)) },
    { label: "Пропущено за матч", value: (s) => (s.goalsAgainstAvg === null ? "—" : formatNumber(s.goalsAgainstAvg)) },
    { label: "Матчи на ноль", value: (s) => String(s.cleanSheets) },
    { label: "Обе забили", value: (s) => (s.bothTeamsScoredShare === null ? "—" : formatPercent(s.bothTeamsScoredShare)) },
    { label: "Тотал больше 2,5", value: (s) => (s.over25Share === null ? "—" : formatPercent(s.over25Share)) },
  ];
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Показатель</TableHead>
            <TableHead className="text-right">Дома</TableHead>
            <TableHead className="text-right">В гостях</TableHead>
            <TableHead className="text-right">Всего</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => (
            <TableRow key={row.label}>
              <TableCell>{row.label}</TableCell>
              <TableCell className="text-right tabular-nums">{row.value(home)}</TableCell>
              <TableCell className="text-right tabular-nums">{row.value(away)}</TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{row.value(overall)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
