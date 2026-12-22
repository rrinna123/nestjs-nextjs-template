"use client";

import { type FormEvent, useEffect, useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import { useSubmit } from "@/hooks/use-submit";
import { api } from "@/lib/api/client";
import type { Competition, Page, PredictionRun } from "@/lib/api/types";
import { formatDateTime, formatNumber } from "@/lib/format";
import { RUN_STATUSES } from "./labels";

export function RunsSection({ hasActiveModel }: { hasActiveModel: boolean }) {
  const runs = useApi<Page<PredictionRun>>("/admin/predictions/runs?limit=10");
  const competitions = useApi<Page<Competition>>("/competitions?limit=100");
  const [competitionId, setCompetitionId] = useState("");
  const { pending, error, submit } = useSubmit();
  const isRunning = runs.data?.items.some((run) => run.status === "pending" || run.status === "running") ?? false;
  const { reload } = runs;

  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(reload, 1000);
    return () => clearInterval(timer);
  }, [isRunning, reload]);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(async () => {
      await api("/admin/predictions/generate", { method: "POST", body: competitionId ? { competitionId: Number(competitionId) } : {} });
      reload();
    });
  }

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Расчёт прогнозов</h2>
      <Card className="p-5">
        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium sm:max-w-sm">
            Матчи
            <Select value={competitionId} onChange={(event) => setCompetitionId(event.target.value)}>
              <option value="">Все предстоящие</option>
              {competitions.data?.items.map((item) => <option key={item.id} value={item.id}>Предстоящие: {item.name}</option>)}
            </Select>
          </label>
          <Button type="submit" loading={pending || isRunning} disabled={!hasActiveModel}>
            {isRunning ? "Идёт расчёт" : "Рассчитать прогнозы"}
          </Button>
        </form>
        {!hasActiveModel && <p className="text-xs text-muted-foreground">Сначала обучите модель и сделайте её активной.</p>}
        <p className="text-xs leading-5 text-muted-foreground">
          Прогноз строится только для матчей, которые ещё не начались. Прежние прогнозы сохраняются в истории.
        </p>
        {error && <Alert tone="error">{error.message}</Alert>}
      </Card>
      {runs.loading && <LoadingState />}
      {runs.error && <ErrorState description={runs.error.message} onRetry={reload} />}
      {runs.data?.items.length === 0 && <EmptyState description="Прогнозы ещё не рассчитывали." />}
      {runs.data?.items.map((run) => <RunCard key={run.id} run={run} />)}
    </section>
  );
}

function RunCard({ run }: { run: PredictionRun }) {
  const [isOpen, setIsOpen] = useState(false);
  const status = RUN_STATUSES[run.status];
  const counters = [
    ["Матчей", run.totalCount],
    ["Рассчитано", run.createdCount],
    ["Пропущено", run.skippedCount],
    ["Ошибок", run.errorCount],
  ] as const;
  return (
    <Card className="gap-3 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          Расчёт №{run.id}
          <span className="ml-2 text-xs font-normal text-muted-foreground">{formatDateTime(run.createdAt)}, {run.modelName}</span>
        </p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {counters.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      {run.errors.length > 0 && (
        <div>
          <Button variant="outline" size="sm" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? "Скрыть причины" : "Почему пропущены"}
          </Button>
          {isOpen && (
            <ul className="mt-3 space-y-2">
              {run.errors.map((item, index) => (
                <li key={index} className="rounded-md bg-muted p-3 text-sm">
                  {item.matchId && <span className="mr-2 text-xs text-muted-foreground">Матч №{item.matchId}</span>}
                  {item.message}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}
