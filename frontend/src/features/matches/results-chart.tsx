"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { FormMatch, MatchForm, MatchInfo } from "@/lib/api/types";
import { formatDate } from "@/lib/format";
import { OUTCOMES } from "./outcome";

/** Разница мячей в каждом матче периода, от старых к новым. Масштаб у обеих команд общий. */
export function ResultsChart({ match, form }: { match: MatchInfo; form: MatchForm }) {
  const differences = [...form.home, ...form.away].map((item) => Math.abs(item.goalsFor - item.goalsAgainst));
  const scale = Math.max(2, ...differences);
  return (
    <Card className="gap-0 p-4">
      <h3 className="text-lg font-semibold">Динамика результатов</h3>
      <p className="text-xs text-muted-foreground">Разница мячей: столбик вверх — победа, вниз — поражение, точка — ничья. Новые матчи справа.</p>
      <div className="mt-4 grid gap-6 sm:grid-cols-2">
        <TeamResults name={match.homeTeam.name} items={form.home} scale={scale} barClass="bg-chart-home" />
        <TeamResults name={match.awayTeam.name} items={form.away} scale={scale} barClass="bg-chart-away" />
      </div>
    </Card>
  );
}

function TeamResults({ name, items, scale, barClass }: { name: string; items: FormMatch[]; scale: number; barClass: string }) {
  const [activeId, setActiveId] = useState<number | null>(null);
  const ordered = [...items].reverse();
  const active = ordered.find((item) => item.matchId === activeId);

  return (
    <figure className="min-w-0">
      <figcaption className="flex items-center gap-2 text-sm font-medium">
        <span className={`h-3 w-3 rounded-sm ${barClass}`} aria-hidden />
        {name}
      </figcaption>
      {ordered.length === 0 ? (
        <p className="py-12 text-center text-sm text-muted-foreground">Нет данных</p>
      ) : (
        <>
          <div className="relative mt-3 flex h-36">
            <div className="absolute inset-x-0 top-1/2 h-px bg-border" aria-hidden />
            {ordered.map((item) => {
              const difference = item.goalsFor - item.goalsAgainst;
              const height = `${(Math.abs(difference) / scale) * 40}%`;
              return (
                <button
                  key={item.matchId}
                  type="button"
                  onMouseEnter={() => setActiveId(item.matchId)}
                  onMouseLeave={() => setActiveId(null)}
                  onFocus={() => setActiveId(item.matchId)}
                  onBlur={() => setActiveId(null)}
                  aria-label={describe(item)}
                  className="relative h-full min-w-0 flex-1 rounded-md hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {difference === 0 ? (
                    <span className={`absolute left-1/2 top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 ring-card ${barClass}`} />
                  ) : (
                    <span
                      className={`absolute left-1/2 w-3/5 max-w-6 -translate-x-1/2 ${barClass} ${difference > 0 ? "bottom-1/2 rounded-t" : "top-1/2 rounded-b"}`}
                      style={{ height }}
                    />
                  )}
                  <span
                    className="absolute inset-x-0 text-xs tabular-nums text-foreground"
                    style={difference >= 0 ? { bottom: `calc(50% + ${difference === 0 ? "8px" : `${height} + 2px`})` } : { top: `calc(50% + ${height} + 2px)` }}
                  >
                    {difference > 0 ? `+${difference}` : difference < 0 ? `−${-difference}` : "0"}
                  </span>
                </button>
              );
            })}
          </div>
          <p className="mt-4 min-h-8 text-xs text-muted-foreground">{active ? describe(active) : "Наведите на столбик или нажмите на него, чтобы увидеть матч."}</p>
        </>
      )}
    </figure>
  );
}

function describe(item: FormMatch): string {
  const date = formatDate(item.matchDate, { day: "numeric", month: "short" });
  return `${date}: ${OUTCOMES[item.outcome].label.toLowerCase()} ${item.goalsFor}:${item.goalsAgainst}, ${item.opponent.name} ${item.isHome ? "(дома)" : "(в гостях)"}`;
}
