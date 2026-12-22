"use client";

import { ErrorState, LoadingState } from "@/components/layout/state-views";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { useApi } from "@/hooks/use-api";
import type { DatasetSummary, ModelCatalog } from "@/lib/api/types";
import { endSentence, formatDate, formatNumber } from "@/lib/format";

/** Состояние Python-сервиса и то, какие данные доступны модели. */
export function DataCard({ catalog }: { catalog: ReturnType<typeof useApi<ModelCatalog>> }) {
  const dataset = useApi<DatasetSummary>("/admin/predictions/dataset");
  const data = dataset.data;
  const availability = data && [
    ["Счёт матча", data.usable, data.finished],
    ["Счёт первого тайма", data.withHalfTime, data.finished],
    ["Удары", data.withShots, data.finished],
    ["Угловые", data.withCorners, data.finished],
  ] as const;

  return (
    <Card className="gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Сервис и данные</h2>
        {catalog.loading ? (
          <Badge>Проверяем сервис...</Badge>
        ) : catalog.data?.available ? (
          <Badge variant="success">Python-сервис работает, v{catalog.data.version}</Badge>
        ) : (
          <Badge variant="danger">Python-сервис недоступен</Badge>
        )}
      </div>
      {catalog.data && !catalog.data.available && <p className="text-sm text-danger">{catalog.data.error}</p>}
      {dataset.loading && <LoadingState />}
      {dataset.error && <ErrorState description={dataset.error.message} onRetry={dataset.reload} />}
      {data && availability && (
        <>
          <p className="text-sm leading-6">
            {endSentence(
              `В выборке ${formatNumber(data.usable)} сыгранных матчей` +
                (data.dateFrom && data.dateTo ? ` с ${formatDate(data.dateFrom)} по ${formatDate(data.dateTo)}` : ""),
            )}
            {data.excludedAwarded > 0 && ` Исключено технических результатов: ${data.excludedAwarded}.`}
          </p>
          <dl className="grid grid-cols-2 gap-3">
            {availability.map(([label, count, total]) => (
              <div key={label} className="rounded-lg bg-muted p-3">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="font-semibold tabular-nums">
                  {count === 0 ? "Нет данных" : count === total ? "Во всех матчах" : `${formatNumber(count)} из ${formatNumber(total)}`}
                </dd>
              </div>
            ))}
          </dl>
          <p className="text-xs leading-5 text-muted-foreground">
            Модель использует только счёт. Удары и угловые появятся, когда подключат источник с этой статистикой.
          </p>
        </>
      )}
    </Card>
  );
}
