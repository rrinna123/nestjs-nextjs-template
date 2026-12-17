"use client";

import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { StandingsTable } from "@/components/sport/standings-table";
import { Select } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import type { Competition, Page, SeasonInfo } from "@/lib/api/types";
import type { StandingRow } from "@/types/football";

/** Таблица соревнования с выбором сезона. maxRows показывает только верх таблицы. */
export function Standings({ competition, maxRows }: { competition: Competition; maxRows?: number }) {
  const seasons = useApi<Page<SeasonInfo>>(`/competitions/${competition.id}/seasons?limit=100`);
  const [chosenId, setChosenId] = useState<number | null>(null);
  const seasonId = chosenId ?? seasons.data?.items[0]?.id ?? null;
  const table = useApi<StandingRow[]>(seasonId === null ? null : `/competitions/${competition.id}/seasons/${seasonId}/standings`);
  const error = seasons.error ?? table.error;

  return (
    <section className="min-w-0 space-y-3">
      <div className="flex items-end justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold">{competition.name}</h3>
          <p className="text-xs text-muted-foreground">{competition.country}</p>
        </div>
        {seasonId !== null && (
          <Select aria-label={`Сезон: ${competition.name}`} className="w-28 shrink-0" value={seasonId} onChange={(event) => setChosenId(Number(event.target.value))}>
            {seasons.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        )}
      </div>
      {error ? (
        <ErrorState description={error.message} onRetry={seasons.error ? seasons.reload : table.reload} />
      ) : seasons.loading || table.loading ? (
        <LoadingState />
      ) : table.data?.length ? (
        <StandingsTable rows={maxRows ? table.data.slice(0, maxRows) : table.data} />
      ) : (
        <EmptyState description="В этом сезоне ещё нет сыгранных матчей." />
      )}
    </section>
  );
}
