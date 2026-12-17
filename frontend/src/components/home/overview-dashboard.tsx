"use client";

import Link from "next/link";
import { useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { MatchCard } from "@/components/sport/match-card";
import { StatBlock } from "@/components/sport/stat-block";
import { useAuth } from "@/features/auth/auth-provider";
import { Standings } from "@/features/competitions/standings";
import { toMatchCard } from "@/features/matches/to-card";
import { useApi } from "@/hooks/use-api";
import type { Competition, MatchInfo, Overview, Page } from "@/lib/api/types";
import { formatNumber } from "@/lib/format";
import { overviewPaths } from "@/lib/overview-data";

export function OverviewDashboard() {
  const { user } = useAuth();
  const totals = useApi<Overview>(overviewPaths.totals);
  const competitions = useApi<Page<Competition>>(overviewPaths.competitions);
  const [upcomingPath] = useState(overviewPaths.upcoming);

  if (totals.loading) return <LoadingState />;
  if (totals.error) return <ErrorState description={totals.error.message} onRetry={totals.reload} />;
  const stats = totals.data!;

  return (
    <div className="space-y-8">
      <PageHeader title="Обзор" description="Матчи и таблицы по данным openfootball." />
      {stats.matches === 0 ? (
        <div className="space-y-4">
          <EmptyState title="В базе пока нет матчей" description="Данные появятся после первого импорта." />
          {user?.role === "admin" && (
            <p className="text-center">
              <Link href="/import" className="text-sm font-medium text-primary hover:underline">Перейти к импорту</Link>
            </p>
          )}
        </div>
      ) : (
        <>
          <section aria-label="Основные показатели" className="grid grid-cols-2 gap-4 xl:grid-cols-4">
            <StatBlock label="Матчей" value={formatNumber(stats.matches)} hint={`Сыграно ${formatNumber(stats.finishedMatches)}`} />
            <StatBlock
              label="Голов"
              value={formatNumber(stats.goals)}
              hint={stats.finishedMatches ? `${formatNumber(stats.goals / stats.finishedMatches)} за матч` : undefined}
            />
            <StatBlock label="Команд" value={stats.teams} />
            <StatBlock label="Соревнований" value={stats.competitions} />
          </section>
          <MatchSection title="Ближайшие матчи" path={upcomingPath} allHref="/matches?status=scheduled" empty="Запланированных матчей в базе нет." />
          <MatchSection title="Последние результаты" path={overviewPaths.latest} allHref="/matches?status=finished" empty="Сыгранных матчей в базе нет." />
          <section className="space-y-4">
            <SectionTitle title="Турнирные таблицы" href="/competitions" link="Все соревнования" />
            {competitions.loading && <LoadingState />}
            {competitions.error && <ErrorState description={competitions.error.message} onRetry={competitions.reload} />}
            <div className="grid gap-6 lg:grid-cols-2">
              {competitions.data?.items.map((item) => <Standings key={item.id} competition={item} maxRows={5} />)}
            </div>
          </section>
        </>
      )}
    </div>
  );
}

function SectionTitle({ title, href, link }: { title: string; href: string; link: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-xl font-semibold">{title}</h2>
      <Link href={href} className="text-sm font-medium text-primary hover:underline">{link}</Link>
    </div>
  );
}

function MatchSection({ title, path, allHref, empty }: { title: string; path: string; allHref: string; empty: string }) {
  const { data, error, loading, reload } = useApi<Page<MatchInfo>>(path);
  return (
    <section className="space-y-4">
      <SectionTitle title={title} href={allHref} link="Все матчи" />
      {loading && <LoadingState />}
      {error && <ErrorState description={error.message} onRetry={reload} />}
      {data?.items.length === 0 && <EmptyState description={empty} />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data?.items.map((match) => <MatchCard key={match.id} match={toMatchCard(match)} href={`/matches/${match.id}`} />)}
      </div>
    </section>
  );
}
