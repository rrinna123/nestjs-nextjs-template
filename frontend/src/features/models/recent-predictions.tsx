"use client";

import Link from "next/link";
import { useState } from "react";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useApi } from "@/hooks/use-api";
import type { Page, PredictionHistoryItem } from "@/lib/api/types";
import { formatDate, formatDateTime, formatPercent } from "@/lib/format";

/** История прогнозов, включая заменённые повторным расчётом. */
export function RecentPredictions() {
  const [page, setPage] = useState(1);
  const { data, error, loading, reload } = useApi<Page<PredictionHistoryItem>>(`/admin/predictions?limit=10&page=${page}`);
  return (
    <section className="space-y-4">
      <h2 className="text-xl font-semibold">История прогнозов</h2>
      {loading && <LoadingState />}
      {error && <ErrorState description={error.message} onRetry={reload} />}
      {data?.items.length === 0 && <EmptyState description="Прогнозов пока нет." />}
      {data && data.items.length > 0 && (
        <>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Матч</TableHead>
                  <TableHead className="text-right">П1</TableHead>
                  <TableHead className="text-right">Х</TableHead>
                  <TableHead className="text-right">П2</TableHead>
                  <TableHead>Модель</TableHead>
                  <TableHead>Рассчитан</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>
                      <Link href={`/matches/${item.matchId}`} className="font-medium hover:text-primary hover:underline">
                        {item.match.homeTeam.name} — {item.match.awayTeam.name}
                      </Link>
                      <span className="block text-xs text-muted-foreground">{formatDate(item.match.matchDate)}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(item.outcome.home)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(item.outcome.draw)}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatPercent(item.outcome.away)}</TableCell>
                    <TableCell className="whitespace-nowrap">
                      {item.model.name} v{item.model.version}
                      {!item.isCurrent && <Badge className="ml-2">Заменён</Badge>}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">{formatDateTime(item.createdAt)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
          {data.meta.totalPages > 1 && (
            <div className="flex items-center justify-center gap-3">
              <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</Button>
              <span className="text-sm tabular-nums text-muted-foreground">{page} из {data.meta.totalPages}</span>
              <Button variant="outline" disabled={page >= data.meta.totalPages} onClick={() => setPage(page + 1)}>Вперёд</Button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
