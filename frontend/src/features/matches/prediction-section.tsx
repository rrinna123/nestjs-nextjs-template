"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Alert } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useAuth } from "@/features/auth/auth-provider";
import { useApi } from "@/hooks/use-api";
import type { MatchDetails, Prediction } from "@/lib/api/types";
import { endSentence, formatDate, formatDateTime, formatNumber, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";

export function PredictionSection({ match }: { match: MatchDetails }) {
  const { user } = useAuth();
  const { data, error, loading, reload } = useApi<Prediction>(`/matches/${match.id}/prediction`);
  const kickoff = Date.parse(match.kickoffAt ?? `${match.matchDate}T00:00:00Z`);
  // Прогноз считают только до начала матча.
  const [openedAt] = useState(Date.now);
  const isUpcoming = match.status === "scheduled" && kickoff > openedAt;

  let content;
  if (loading) content = <LoadingState label="Загружаем прогноз..." />;
  else if (error?.code === "PREDICTION_NOT_FOUND") {
    content = isUpcoming ? (
      <EmptyState title="Прогноз ещё не рассчитан" description="Его рассчитывает администратор для всех предстоящих матчей.">
        {user?.role === "admin" && (
          <Link href="/models" className="mt-2 inline-block text-sm font-medium text-primary hover:underline">Рассчитать на странице моделей</Link>
        )}
      </EmptyState>
    ) : (
      <EmptyState title="Прогноза нет" description="Модель считает прогноз только до начала матча. Для этого матча его не рассчитали заранее." />
    );
  } else if (error?.status === 404 && error.code === "NOT_FOUND") {
    content = (
      <ErrorState
        title="Сервер не знает о прогнозах"
        description="Backend запущен по старой версии. Остановите проект (Ctrl+C) и снова выполните npm.cmd start."
      />
    );
  } else if (error) content = <ErrorState title="Не удалось загрузить прогноз" description={error.message} onRetry={reload} />;
  else if (data) content = <PredictionCard match={match} prediction={data} />;

  return (
    <section className="space-y-4">
      <h2 className="text-2xl font-semibold">Прогноз модели</h2>
      {content}
    </section>
  );
}

function PredictionCard({ match, prediction }: { match: MatchDetails; prediction: Prediction }) {
  const { outcome, expectedGoals, topScores, totals, trainingData, model } = prediction;
  const rows = [
    { key: "home", label: `Победа ${match.homeTeam.name}`, value: outcome.home, bar: "bg-chart-home" },
    { key: "draw", label: "Ничья", value: outcome.draw, bar: "bg-muted-foreground/60" },
    { key: "away", label: `Победа ${match.awayTeam.name}`, value: outcome.away, bar: "bg-chart-away" },
  ] as const;
  const actual =
    match.status === "finished" && match.homeScore !== null && match.awayScore !== null
      ? match.homeScore > match.awayScore ? "home" : match.homeScore < match.awayScore ? "away" : "draw"
      : null;

  return (
    <Card className="gap-6 p-5">
      <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
        <Badge variant="primary">{model.name} v{model.version}</Badge>
        <span>Рассчитан {formatDateTime(prediction.createdAt)}</span>
        {!prediction.madeBeforeKickoff && <Badge variant="warning">Рассчитан после начала матча</Badge>}
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {rows.map((row) => (
          <div key={row.key} className={cn("rounded-lg p-3", actual === row.key && "ring-2 ring-primary")}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="min-w-0 truncate text-sm">{row.label}</span>
              <span className="text-2xl font-bold tabular-nums">{formatPercent(row.value)}</span>
            </div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="presentation">
              <div className={cn("h-full rounded-full", row.bar)} style={{ width: `${row.value * 100}%` }} />
            </div>
            {actual === row.key && <p className="mt-2 text-xs font-medium text-primary">Так и закончился матч</p>}
          </div>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-4">
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-xs text-muted-foreground">Ожидаемые голы</dt>
              <dd className="text-xl font-semibold tabular-nums">
                {formatNumber(round(expectedGoals.home))} : {formatNumber(round(expectedGoals.away))}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Обе забьют</dt>
              <dd className="text-xl font-semibold tabular-nums">{formatPercent(prediction.bothTeamsScore)}</dd>
            </div>
          </dl>
          <div>
            <h3 className="mb-2 text-sm font-medium">Самые вероятные счета</h3>
            <ol className="flex flex-wrap gap-2">
              {topScores.map((score) => (
                <li key={`${score.home}-${score.away}`} className="rounded-lg bg-muted px-3 py-2 text-center">
                  <span className="block text-lg font-bold tabular-nums">{score.home} : {score.away}</span>
                  <span className="text-xs text-muted-foreground">{formatPercent(score.probability)}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-sm font-medium">Тоталы голов</h3>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Линия</TableHead>
                <TableHead className="text-right">Больше (ТБ)</TableHead>
                <TableHead className="text-right">Меньше (ТМ)</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {totals.map((total) => (
                <TableRow key={total.line}>
                  <TableCell>{formatNumber(total.line)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPercent(total.over)}</TableCell>
                  <TableCell className="text-right tabular-nums">{formatPercent(total.under)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </div>

      {prediction.warnings.map((warning) => <Alert key={warning}>{warning}</Alert>)}

      <p className="border-t pt-3 text-xs leading-5 text-muted-foreground">
        {endSentence(
          `Модель учла ${trainingData.matches} матчей лиги` +
            (trainingData.dateFrom && trainingData.dateTo ? ` с ${formatDate(trainingData.dateFrom)} по ${formatDate(trainingData.dateTo)}` : ""),
        )}{" "}
        Это оценка по прошлым результатам, а не гарантия: составы, травмы и мотивацию модель не знает. Прогноз не предназначен для ставок.
      </p>
    </Card>
  );
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}
