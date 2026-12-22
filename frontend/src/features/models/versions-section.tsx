"use client";

import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { useApi } from "@/hooks/use-api";
import { useSubmit } from "@/hooks/use-submit";
import { api } from "@/lib/api/client";
import type { Metrics, ModelReport, ModelVersion, Page } from "@/lib/api/types";
import { endSentence, formatDate, formatDateTime, formatMetric, formatNumber, formatPercent } from "@/lib/format";
import { OUTCOME_LABELS, PARAM_LABELS, VERSION_STATUSES } from "./labels";

type Versions = ReturnType<typeof useApi<Page<ModelVersion>>>;

export function VersionsSection({ versions }: { versions: Versions }) {
  const { pending, error, submit } = useSubmit();
  const activate = (id: number) =>
    submit(async () => {
      await api(`/admin/models/${id}/activate`, { method: "PATCH" });
      versions.reload();
    });

  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">Версии модели</h2>
      {error && <Alert tone="error">{error.message}</Alert>}
      {versions.loading && <LoadingState />}
      {versions.error && <ErrorState description={versions.error.message} onRetry={versions.reload} />}
      {versions.data?.items.length === 0 && <EmptyState description="Версий пока нет. Обучите первую." />}
      {versions.data?.items.map((version) => (
        <VersionCard key={version.id} version={version} busy={pending} onActivate={() => void activate(version.id)} />
      ))}
    </section>
  );
}

function VersionCard({ version, busy, onActivate }: { version: ModelVersion; busy: boolean; onActivate: () => void }) {
  const [isOpen, setIsOpen] = useState(false);
  const status = VERSION_STATUSES[version.status];
  const report = version.report;
  return (
    <Card className="gap-4 p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-lg font-semibold">{version.modelName} v{version.version}</h3>
          <Badge variant={status.variant}>{status.label}</Badge>
          {version.isActive && <Badge variant="primary">Активная</Badge>}
        </div>
        {version.status === "ready" && !version.isActive && (
          <Button variant="outline" size="sm" disabled={busy} onClick={onActivate}>Сделать активной</Button>
        )}
      </div>
      <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        <Fact label="Обучена" value={version.trainedAt ? formatDateTime(version.trainedAt) : "—"} />
        <Fact
          label="Период данных"
          value={version.dataFrom && version.dataTo ? `${formatDate(version.dataFrom)} — ${formatDate(version.dataTo)}` : "—"}
        />
        <Fact label="Матчей в выборке" value={version.trainingMatches === null ? "—" : formatNumber(version.trainingMatches)} />
      </dl>
      <p className="text-xs text-muted-foreground">
        Параметры: {Object.entries(version.params).map(([key, value]) => `${PARAM_LABELS[key]?.label ?? key} ${formatNumber(value)}`).join(", ") || "по умолчанию"}
      </p>
      {version.status === "failed" && <Alert tone="error">{version.errorMessage}</Alert>}
      {report && (
        <>
          <MetricsTable report={report} />
          <Button variant="ghost" size="sm" className="w-fit" aria-expanded={isOpen} onClick={() => setIsOpen(!isOpen)}>
            {isOpen ? "Скрыть отчёт" : "Подробный отчёт"}
          </Button>
          {isOpen && <Report report={report} />}
        </>
      )}
    </Card>
  );
}

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="font-medium">{value}</dd>
    </div>
  );
}

const METRICS: { key: keyof Metrics; label: string; hint: string; percent?: boolean }[] = [
  { key: "brier", label: "Brier Score исходов", hint: "Ниже — лучше. 0 — идеально" },
  { key: "logLoss", label: "Log Loss", hint: "Ниже — лучше. Сильно наказывает уверенные ошибки" },
  { key: "accuracy", label: "Угадан исход", hint: "Доля матчей, где самый вероятный исход совпал", percent: true },
  { key: "over25Brier", label: "Brier ТБ 2,5", hint: "Ниже — лучше" },
  { key: "bttsBrier", label: "Brier «Обе забьют»", hint: "Ниже — лучше" },
];

function MetricsTable({ report }: { report: ModelReport }) {
  const value = (metrics: Metrics, key: keyof Metrics, percent?: boolean) => {
    const item = metrics[key];
    if (item === null || item === undefined) return "—";
    return percent ? formatPercent(item) : formatMetric(item);
  };
  return (
    <div>
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Показатель</TableHead>
            <TableHead className="text-right">Модель</TableHead>
            <TableHead className="text-right">Базовая</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {METRICS.map((metric) => (
            <TableRow key={metric.key}>
              <TableCell>
                <span className="block">{metric.label}</span>
                <span className="text-xs text-muted-foreground">{metric.hint}</span>
              </TableCell>
              <TableCell className="text-right font-semibold tabular-nums">{value(report.metrics, metric.key, metric.percent)}</TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">{value(report.baseline, metric.key, metric.percent)}</TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {endSentence(
          `Проверено на ${formatNumber(report.metrics.matches)} матчах` +
            (report.evaluatedFrom && report.evaluatedTo ? ` с ${formatDate(report.evaluatedFrom)} по ${formatDate(report.evaluatedTo)}` : ""),
        )}{" "}
        Базовая модель всегда даёт частоты исходов в лиге, она не знает команд. Для ТБ и «Обе забьют» сравнения с ней нет.
      </p>
    </div>
  );
}

function Report({ report }: { report: ModelReport }) {
  return (
    <div className="space-y-6">
      <div>
        <h4 className="font-semibold">Соответствие вероятностей частоте исходов</h4>
        <p className="mb-3 text-xs leading-5 text-muted-foreground">
          Если модель даёт 40%, событие должно сбываться примерно в 40% случаев. Средний разрыв:{" "}
          {report.calibrationError === null ? "нет данных" : `${formatNumber(report.calibrationError * 100)} п. п.`}
        </p>
        <div className="grid gap-4 lg:grid-cols-3">
          {(Object.keys(OUTCOME_LABELS) as (keyof typeof OUTCOME_LABELS)[]).map((outcome) => (
            <div key={outcome}>
              <p className="mb-1 text-sm font-medium">{OUTCOME_LABELS[outcome]}</p>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Прогноз</TableHead>
                    <TableHead className="text-right">Сбылось</TableHead>
                    <TableHead className="text-right">Матчей</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {report.calibration[outcome].map((bin) => (
                    <TableRow key={bin.from}>
                      <TableCell className="tabular-nums">{formatPercent(bin.predicted)}</TableCell>
                      <TableCell className="text-right tabular-nums">{formatPercent(bin.observed)}</TableCell>
                      <TableCell className="text-right tabular-nums text-muted-foreground">{bin.count}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
