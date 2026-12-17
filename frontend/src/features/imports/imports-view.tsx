"use client";

import { type FormEvent, useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Select } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import { useSubmit } from "@/hooks/use-submit";
import { api } from "@/lib/api/client";
import type { ImportErrorItem, ImportJob, ImportStatus, Page } from "@/lib/api/types";
import { formatDateTime, formatNumber } from "@/lib/format";

interface Dataset {
  key: string;
  title: string;
  file: string;
}

const STATUSES: Record<ImportStatus, { label: string; variant: "neutral" | "primary" | "success" | "warning" | "danger" }> = {
  pending: { label: "В очереди", variant: "neutral" },
  running: { label: "Выполняется", variant: "primary" },
  completed: { label: "Завершён", variant: "success" },
  completed_with_errors: { label: "Завершён с ошибками", variant: "warning" },
  failed: { label: "Не выполнен", variant: "danger" },
};

const isActive = (job: ImportJob) => job.status === "pending" || job.status === "running";

export function ImportsView() {
  const [page, setPage] = useState(1);
  const jobs = useApi<Page<ImportJob>>(`/imports?limit=10&page=${page}`);
  const hasActive = jobs.data?.items.some(isActive) ?? false;
  const { reload } = jobs;

  useEffect(() => {
    if (!hasActive) return;
    const timer = setInterval(reload, 1000);
    return () => clearInterval(timer);
  }, [hasActive, reload]);

  return (
    <div className="space-y-8">
      <PageHeader title="Импорт данных" description="Источник: openfootball/europe, лицензия CC0. Повторный запуск обновляет матчи и не создаёт дублей." />
      <StartForm disabled={hasActive} onStarted={() => { setPage(1); reload(); }} />
      <section className="space-y-4">
        <h2 className="text-xl font-semibold">История запусков</h2>
        {jobs.loading && <LoadingState />}
        {jobs.error && <ErrorState description={jobs.error.message} onRetry={reload} />}
        {jobs.data?.items.length === 0 && <EmptyState description="Импорт ещё не запускали." />}
        {jobs.data?.items.map((job) => <JobCard key={job.id} job={job} />)}
        {jobs.data && jobs.data.meta.totalPages > 1 && (
          <div className="flex items-center justify-center gap-3">
            <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</Button>
            <span className="text-sm tabular-nums text-muted-foreground">{page} из {jobs.data.meta.totalPages}</span>
            <Button variant="outline" disabled={page >= jobs.data.meta.totalPages} onClick={() => setPage(page + 1)}>Вперёд</Button>
          </div>
        )}
      </section>
    </div>
  );
}

function StartForm({ disabled, onStarted }: { disabled: boolean; onStarted: () => void }) {
  const datasets = useApi<Dataset[]>("/imports/datasets");
  const [excluded, setExcluded] = useState<string[]>([]);
  const [origin, setOrigin] = useState("snapshot");
  const { pending, error, submit } = useSubmit();
  const selected = datasets.data?.filter((item) => !excluded.includes(item.key)).map((item) => item.key) ?? [];

  if (datasets.loading) return <LoadingState />;
  if (datasets.error) return <ErrorState description={datasets.error.message} onRetry={datasets.reload} />;

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    void submit(async () => {
      await api("/imports", { method: "POST", body: { origin, datasets: selected } });
      onStarted();
    });
  }

  return (
    <Card className="p-5">
      <form onSubmit={handleSubmit} className="space-y-5">
        <h2 className="text-lg font-semibold">Новый импорт</h2>
        {error && <Alert tone="error">{error.message}</Alert>}
        <fieldset className="grid gap-2 sm:grid-cols-2">
          <legend className="mb-2 text-sm font-medium">Наборы данных</legend>
          {datasets.data?.map((item) => (
            <Checkbox
              key={item.key}
              label={item.title}
              checked={!excluded.includes(item.key)}
              onChange={(event) =>
                setExcluded((current) => (event.target.checked ? current.filter((key) => key !== item.key) : [...current, item.key]))
              }
            />
          ))}
        </fieldset>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
          <label className="flex flex-1 flex-col gap-1.5 text-sm font-medium sm:max-w-md">
            Откуда взять файлы
            <Select value={origin} onChange={(event) => setOrigin(event.target.value)}>
              <option value="snapshot">Копия в проекте, работает без интернета</option>
              <option value="github">Свежая версия с GitHub</option>
            </Select>
          </label>
          <Button type="submit" loading={pending || disabled} disabled={selected.length === 0}>
            {disabled ? "Импорт выполняется" : "Запустить импорт"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

function JobCard({ job }: { job: ImportJob }) {
  const [isOpen, setIsOpen] = useState(false);
  const status = STATUSES[job.status];
  const counters = [
    ["Обработано", job.totalCount],
    ["Добавлено", job.createdCount],
    ["Обновлено", job.updatedCount],
    ["Без изменений", job.skippedCount],
    ["Ошибок", job.errorCount],
  ] as const;
  return (
    <Card className="gap-4 p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-medium">
          Импорт №{job.id}
          <span className="ml-2 text-xs font-normal text-muted-foreground">
            {formatDateTime(job.createdAt)}, {job.origin === "github" ? "GitHub" : "копия в проекте"}
          </span>
        </p>
        <Badge variant={status.variant}>{status.label}</Badge>
      </div>
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-5">
        {counters.map(([label, value]) => (
          <div key={label}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="text-lg font-semibold tabular-nums">{formatNumber(value)}</dd>
          </div>
        ))}
      </dl>
      {job.errorCount > 0 && !isActive(job) && (
        <div>
          <Button variant="outline" size="sm" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? "Скрыть ошибки" : "Показать ошибки"}
          </Button>
          {isOpen && <JobErrors jobId={job.id} />}
        </div>
      )}
    </Card>
  );
}

function JobErrors({ jobId }: { jobId: number }) {
  const { data, error, loading, reload } = useApi<Page<ImportErrorItem>>(`/imports/${jobId}/errors?limit=100`);
  if (loading) return <LoadingState />;
  if (error) return <ErrorState description={error.message} onRetry={reload} />;
  return (
    <ul className="mt-3 space-y-3">
      {data?.items.map((item) => (
        <li key={item.id} className="rounded-md bg-muted p-3 text-sm">
          <p className="font-medium">{item.message}</p>
          {item.sourceFile && (
            <p className="text-xs text-muted-foreground">{item.sourceFile}{item.lineNumber && `, строка ${item.lineNumber}`}</p>
          )}
          {item.rawRecord && <code className="mt-1 block overflow-x-auto whitespace-pre text-xs">{item.rawRecord}</code>}
        </li>
      ))}
      {data && data.meta.total > data.items.length && (
        <li className="text-xs text-muted-foreground">Показаны первые {data.items.length} из {data.meta.total}.</li>
      )}
    </ul>
  );
}
