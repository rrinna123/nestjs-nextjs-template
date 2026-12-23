"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { ResultRow } from "@/components/sport/result-row";
import { StatBlock } from "@/components/sport/stat-block";
import { TeamCrest } from "@/components/sport/team-crest";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { toMatchCard } from "@/features/matches/to-card";
import { useApi } from "@/hooks/use-api";
import type { Competition, MatchInfo, Page, SeasonInfo, Statistics, TeamRate } from "@/lib/api/types";
import { endSentence, formatDate, formatNumber, formatPercent } from "@/lib/format";
import { GoalsByMonthChart } from "./goals-by-month-chart";

export function StatisticsView() {
  const [competitionId, setCompetitionId] = useState("");
  const [seasonId, setSeasonId] = useState("");
  const competitions = useApi<Page<Competition>>("/competitions?limit=100");
  const seasons = useApi<Page<SeasonInfo>>(competitionId ? `/competitions/${competitionId}/seasons?limit=100` : null);
  const params = new URLSearchParams();
  if (competitionId) params.set("competitionId", competitionId);
  if (seasonId) params.set("seasonId", seasonId);
  const stats = useApi<Statistics>(`/statistics?${params}`);

  return (
    <div className="space-y-8">
      <PageHeader title="Статистика" description="Голы, исходы и рекорды по сыгранным матчам. Технические результаты не учитываются." />
      <div className="grid grid-cols-2 gap-3 sm:max-w-xl" role="search" aria-label="Фильтры статистики">
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Соревнование
          <Select value={competitionId} onChange={(e) => { setCompetitionId(e.target.value); setSeasonId(""); }}>
            <option value="">Все</option>
            {competitions.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </label>
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Сезон
          <Select value={seasonId} disabled={!competitionId} onChange={(e) => setSeasonId(e.target.value)}>
            <option value="">{competitionId ? "Все" : "Выберите лигу"}</option>
            {seasons.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </label>
      </div>
      {stats.loading && <LoadingState />}
      {stats.error && <ErrorState description={stats.error.message} onRetry={stats.reload} />}
      {stats.data && (stats.data.totals.matches === 0 ? (
        <EmptyState title="Сыгранных матчей нет" description="Выберите другой сезон или соревнование." />
      ) : (
        <Content data={stats.data} />
      ))}
    </div>
  );
}

function Content({ data }: { data: Statistics }) {
  const { totals } = data;
  const share = (value: number | null) => (value === null ? "—" : formatPercent(value));
  const outcomes = [
    { label: "Победы хозяев", value: totals.homeWinShare ?? 0, className: "bg-chart-home" },
    { label: "Ничьи", value: totals.drawShare ?? 0, className: "bg-muted-foreground/50" },
    { label: "Победы гостей", value: totals.awayWinShare ?? 0, className: "bg-chart-away" },
  ];
  const maxScore = Math.max(...data.scores.map((s) => s.count));

  return (
    <>
      <p className="text-sm text-muted-foreground">
        {endSentence(
          `${formatNumber(totals.matches)} матчей` +
            (totals.dateFrom && totals.dateTo ? ` с ${formatDate(totals.dateFrom)} по ${formatDate(totals.dateTo)}` : ""),
        )}
      </p>
      <section aria-label="Основные показатели" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <StatBlock label="Голов за матч" value={formatNumber(totals.goalsPerMatch ?? 0)} hint={`Всего ${formatNumber(totals.goals)}`} />
        <StatBlock label="Тотал больше 2,5" value={share(totals.over25Share)} hint="Доля матчей" />
        <StatBlock label="Обе забили" value={share(totals.bothTeamsScoredShare)} hint="Доля матчей" />
        <StatBlock label="Голы 1-го тайма" value={share(totals.firstHalfGoalsShare)} hint="Доля от всех голов" />
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card className="gap-4 p-5">
          <h2 className="text-lg font-semibold">Исходы матчей</h2>
          <div className="flex h-4 gap-0.5 overflow-hidden rounded-full" aria-hidden>
            {outcomes.map((item) => <div key={item.label} className={item.className} style={{ flexGrow: item.value }} />)}
          </div>
          <dl className="space-y-2 text-sm">
            {outcomes.map((item) => (
              <div key={item.label} className="flex items-center gap-2">
                <i className={`h-3 w-3 shrink-0 rounded-sm ${item.className}`} aria-hidden />
                <dt className="flex-1">{item.label}</dt>
                <dd className="font-semibold tabular-nums">{formatPercent(item.value)}</dd>
              </div>
            ))}
          </dl>
          <p className="text-xs text-muted-foreground">Хотя бы одна команда не забила в {share(totals.cleanSheetShare)} матчей.</p>
        </Card>
        <Card className="gap-3 p-5">
          <h2 className="text-lg font-semibold">Самые частые счета</h2>
          <ul className="space-y-2">
            {data.scores.map((score) => (
              <li key={`${score.home}-${score.away}`} className="grid grid-cols-[3rem_1fr_3.5rem] items-center gap-3 text-sm">
                <span className="font-bold tabular-nums">{score.home} : {score.away}</span>
                <span className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span className="block h-full rounded-full bg-chart-home" style={{ width: `${(score.count / maxScore) * 100}%` }} />
                </span>
                <span className="text-right tabular-nums text-muted-foreground">{formatPercent(score.count / totals.matches)}</span>
              </li>
            ))}
          </ul>
        </Card>
      </div>

      <GoalsByMonthChart data={data.byMonth} />

      <div className="grid gap-6 lg:grid-cols-2">
        <RateCard title="Лучшие атаки" caption="Забито за матч" items={data.bestAttack} />
        <RateCard title="Лучшие защиты" caption="Пропущено за матч" items={data.bestDefence} />
      </div>
      <p className="-mt-4 text-xs text-muted-foreground">В рейтинги попадают команды, сыгравшие хотя бы 5 матчей.</p>

      <div className="grid gap-6 lg:grid-cols-2">
        <MatchList title="Самые результативные матчи" items={data.highestScoring} />
        <MatchList title="Самые крупные победы" items={data.biggestWins} />
      </div>
    </>
  );
}

function RateCard({ title, caption, items }: { title: string; caption: string; items: TeamRate[] }) {
  return (
    <Card className="gap-3 p-5">
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">{title}</h2>
        <span className="text-xs text-muted-foreground">{caption}</span>
      </div>
      <ol className="divide-y">
        {items.map((item, index) => (
          <li key={item.team.id}>
            <Link href={`/teams/${item.team.id}`} className="flex items-center gap-3 rounded-md py-2 hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="w-4 text-sm tabular-nums text-muted-foreground">{index + 1}</span>
              <TeamCrest team={item.team} size="sm" />
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{item.team.name}</span>
              <span className="text-xs text-muted-foreground">{item.goals} за {item.played}</span>
              <span className="w-10 text-right font-semibold tabular-nums">{formatNumber(item.perMatch)}</span>
            </Link>
          </li>
        ))}
      </ol>
    </Card>
  );
}

function MatchList({ title, items }: { title: string; items: MatchInfo[] }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      <ul className="space-y-3">
        {items.map((item) => (
          <li key={item.id}>
            <Link href={`/matches/${item.id}`} className="block space-y-1 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
              <span className="text-xs text-muted-foreground">{formatDate(item.matchDate)}, {item.competition.name}</span>
              <ResultRow match={toMatchCard(item)} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
