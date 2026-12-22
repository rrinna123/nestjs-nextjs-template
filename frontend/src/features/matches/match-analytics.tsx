"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Button } from "@/components/ui/button";
import { useApi } from "@/hooks/use-api";
import type { HeadToHead, MatchDetails, MatchForm, MatchStats } from "@/lib/api/types";
import { ComparisonSection, MatchStatsSection } from "./comparison-section";
import { FormSection } from "./form-section";
import { HeadToHeadSection } from "./head-to-head-section";
import { MatchHeader } from "./match-header";
import { PredictionSection } from "./prediction-section";
import { ResultsChart } from "./results-chart";

const PERIODS = [5, 10] as const;

export function MatchAnalytics({ id }: { id: string }) {
  const isValidId = /^[1-9]\d{0,9}$/.test(id);
  const match = useApi<MatchDetails>(isValidId ? `/matches/${id}` : null);

  if (!isValidId || match.error?.status === 404 || match.error?.status === 400) {
    return (
      <div className="space-y-4">
        <EmptyState title="Матч не найден" description="Возможно, ссылка устарела или в ней ошибка." />
        <p className="text-center"><Link href="/matches" className="text-sm font-medium text-primary hover:underline">Выбрать другой матч</Link></p>
      </div>
    );
  }
  if (match.error) return <ErrorState description={match.error.message} onRetry={match.reload} />;
  if (!match.data) return <LoadingState label="Загружаем матч..." />;
  return (
    <div className="space-y-8">
      <div>
        <Link href="/matches" className="mb-4 inline-block text-sm font-medium text-primary hover:underline">← Все матчи</Link>
        <MatchHeader match={match.data} />
      </div>
      <PredictionSection match={match.data} />
      <Analytics match={match.data} />
    </div>
  );
}

function Analytics({ match }: { match: MatchDetails }) {
  const [limit, setLimit] = useState<(typeof PERIODS)[number]>(5);
  const form = useApi<MatchForm>(`/matches/${match.id}/form?limit=${limit}`);
  const stats = useApi<MatchStats>(`/matches/${match.id}/stats?limit=${limit}`);
  const headToHead = useApi<HeadToHead>(`/matches/${match.id}/head-to-head?limit=5`);

  return (
    <>
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold">Форма команд</h2>
          <div role="group" aria-label="Период" className="inline-flex gap-1 rounded-lg bg-muted p-1">
            {PERIODS.map((value) => (
              <Button key={value} size="sm" variant={value === limit ? "outline" : "ghost"} aria-pressed={value === limit} onClick={() => setLimit(value)}>
                {value} матчей
              </Button>
            ))}
          </div>
        </div>
        {form.loading && <LoadingState />}
        {form.error && <ErrorState description={form.error.message} onRetry={form.reload} />}
        {form.data && (form.data.home.length || form.data.away.length ? (
          <>
            <FormSection match={match} form={form.data} />
            <ResultsChart match={match} form={form.data} />
          </>
        ) : (
          <EmptyState title="Недостаточно данных для анализа" description="В базе нет матчей этих команд, сыгранных до выбранного." />
        ))}
      </section>

      {stats.loading && <LoadingState />}
      {stats.error && <ErrorState description={stats.error.message} onRetry={stats.reload} />}
      {stats.data && (
        <div className="grid gap-8 lg:grid-cols-2">
          <ComparisonSection match={match} stats={stats.data} />
          <MatchStatsSection match={match} stats={stats.data} />
        </div>
      )}

      {headToHead.loading && <LoadingState />}
      {headToHead.error && <ErrorState description={headToHead.error.message} onRetry={headToHead.reload} />}
      {headToHead.data && <HeadToHeadSection match={match} data={headToHead.data} />}

      <p className="text-xs leading-5 text-muted-foreground">
        Источник: {match.source}. Форма, сравнение и очные встречи считаются только по матчам, сыгранным до даты этого матча.
      </p>
    </>
  );
}
