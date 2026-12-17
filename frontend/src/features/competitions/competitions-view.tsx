"use client";

import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { useApi } from "@/hooks/use-api";
import type { Competition, Page } from "@/lib/api/types";
import { Standings } from "./standings";

export function CompetitionsView() {
  const { data, error, loading, reload } = useApi<Page<Competition>>("/competitions?limit=100");
  return (
    <div className="space-y-8">
      <PageHeader title="Соревнования" description="Таблицы считаются по сыгранным матчам. При равенстве очков выше команда с лучшей разницей мячей, регламент лиги может отличаться." />
      {loading && <LoadingState />}
      {error && <ErrorState description={error.message} onRetry={reload} />}
      {data?.items.length === 0 && <EmptyState description="Соревнования появятся после импорта." />}
      <div className="grid gap-8 xl:grid-cols-2">
        {data?.items.map((item) => <Standings key={item.id} competition={item} />)}
      </div>
    </div>
  );
}
