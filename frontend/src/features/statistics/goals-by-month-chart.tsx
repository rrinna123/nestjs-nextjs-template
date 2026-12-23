"use client";

import { useState } from "react";
import { Card } from "@/components/ui/card";
import type { Statistics } from "@/lib/api/types";
import { formatNumber, plural } from "@/lib/format";

const MONTHS = ["янв", "фев", "мар", "апр", "май", "июн", "июл", "авг", "сен", "окт", "ноя", "дек"];

function monthLabel(month: string): string {
  const [year, index] = month.split("-");
  return `${MONTHS[Number(index) - 1]} ${year.slice(2)}`;
}

/** Средние голы за матч по месяцам. Одна серия, поэтому без легенды. */
export function GoalsByMonthChart({ data }: { data: Statistics["byMonth"] }) {
  const [active, setActive] = useState<string | null>(null);
  const max = Math.max(...data.map((item) => item.goalsPerMatch), 1);
  const scale = Math.ceil(max);
  const current = data.find((item) => item.month === active);
  const showValues = data.length <= 14;

  return (
    <Card className="gap-3 p-5">
      <h2 className="text-lg font-semibold">Голы за матч по месяцам</h2>
      <div className="flex gap-2">
        <div className="flex h-48 flex-col justify-between pb-6 text-right text-xs tabular-nums text-muted-foreground" aria-hidden>
          <span>{scale}</span>
          <span>0</span>
        </div>
        <div className="min-w-0 flex-1 overflow-x-auto">
          <div className="relative flex h-48 min-w-fit items-end gap-1 border-b border-border pb-0" style={{ minWidth: `${data.length * 28}px` }}>
            {data.map((item) => (
              <button
                key={item.month}
                type="button"
                onMouseEnter={() => setActive(item.month)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(item.month)}
                onBlur={() => setActive(null)}
                aria-label={`${monthLabel(item.month)}: ${formatNumber(item.goalsPerMatch)} гола за матч, ${item.matches} матчей`}
                className="group relative flex h-full min-w-6 flex-1 flex-col justify-end rounded-t hover:bg-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {showValues && (
                  <span className="mb-1 text-center text-[10px] tabular-nums text-foreground">{formatNumber(item.goalsPerMatch)}</span>
                )}
                <span
                  className="mx-auto block w-3/5 max-w-8 rounded-t bg-chart-home group-hover:opacity-80"
                  style={{ height: `${(item.goalsPerMatch / scale) * 100}%` }}
                />
              </button>
            ))}
          </div>
          <div className="mt-1 flex gap-1" style={{ minWidth: `${data.length * 28}px` }} aria-hidden>
            {data.map((item) => (
              <span key={item.month} className="min-w-6 flex-1 text-center text-[10px] leading-3 text-muted-foreground">
                {monthLabel(item.month)}
              </span>
            ))}
          </div>
        </div>
      </div>
      <p className="min-h-5 text-xs text-muted-foreground">
        {current
          ? `${monthLabel(current.month)}: ${formatNumber(current.goalsPerMatch)} гола за матч, ${plural(current.matches, "матч", "матча", "матчей")}, ${plural(current.goals, "гол", "гола", "голов")}`
          : "Наведите на столбик, чтобы увидеть подробности."}
      </p>
    </Card>
  );
}
