"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { MatchCard } from "@/components/sport/match-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import type { Competition, MatchInfo, Page, SeasonInfo } from "@/lib/api/types";
import { plural } from "@/lib/format";
import { toMatchCard } from "./to-card";

const FILTERS = ["competitionId", "seasonId", "status", "dateFrom", "dateTo", "order", "page"] as const;
type Filter = (typeof FILTERS)[number];

/** Фильтры живут в адресе: работает кнопка «Назад», ссылкой можно поделиться. */
export function MatchesView() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const value = (name: Filter) => params.get(name) ?? "";

  const query = new URLSearchParams({ limit: "12" });
  for (const name of FILTERS) if (value(name)) query.set(name, value(name));
  // Ближайшие матчи удобнее читать от ранних к поздним.
  if (!value("order")) query.set("order", value("status") === "scheduled" ? "asc" : "desc");

  const matches = useApi<Page<MatchInfo>>(`/matches?${query}`);
  const competitions = useApi<Page<Competition>>("/competitions?limit=100");
  const competitionId = value("competitionId");
  const seasons = useApi<Page<SeasonInfo>>(/^\d+$/.test(competitionId) ? `/competitions/${competitionId}/seasons?limit=100` : null);

  function update(changes: Partial<Record<Filter, string>>) {
    const next = new URLSearchParams(params);
    if (!("page" in changes)) next.delete("page");
    for (const [name, item] of Object.entries(changes)) {
      if (item) next.set(name, item);
      else next.delete(name);
    }
    router.replace(`${pathname}?${next}`, { scroll: "page" in changes });
  }

  const meta = matches.data?.meta;
  return (
    <div className="space-y-6">
      <PageHeader title="Матчи" description="Выберите матч, чтобы открыть его аналитику." />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-6" role="search" aria-label="Фильтры матчей">
        <Field label="Соревнование">
          <Select value={competitionId} onChange={(e) => update({ competitionId: e.target.value, seasonId: "" })}>
            <option value="">Все</option>
            {competitions.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Сезон">
          <Select value={value("seasonId")} disabled={!competitionId} onChange={(e) => update({ seasonId: e.target.value })}>
            <option value="">{competitionId ? "Все" : "Выберите лигу"}</option>
            {seasons.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </Field>
        <Field label="Статус">
          <Select value={value("status")} onChange={(e) => update({ status: e.target.value })}>
            <option value="">Все</option>
            <option value="finished">Завершённые</option>
            <option value="scheduled">Запланированные</option>
            <option value="postponed">Перенесённые</option>
            <option value="cancelled">Отменённые</option>
          </Select>
        </Field>
        <Field label="Порядок">
          <Select value={query.get("order") ?? "desc"} onChange={(e) => update({ order: e.target.value })}>
            <option value="desc">Сначала новые</option>
            <option value="asc">Сначала старые</option>
          </Select>
        </Field>
        <Input label="С даты" type="date" value={value("dateFrom")} onChange={(e) => update({ dateFrom: e.target.value })} />
        <Input label="По дату" type="date" value={value("dateTo")} onChange={(e) => update({ dateTo: e.target.value })} />
      </div>
      <div className="flex min-h-8 items-center justify-between gap-3 text-sm text-muted-foreground" aria-live="polite">
        <span>{meta && `Найдено: ${plural(meta.total, "матч", "матча", "матчей")}`}</span>
        {FILTERS.some((name) => value(name)) && (
          <Button variant="ghost" size="sm" onClick={() => router.replace(pathname)}>Сбросить фильтры</Button>
        )}
      </div>
      {matches.loading && <LoadingState />}
      {matches.error && <ErrorState description={matches.error.message} onRetry={matches.reload} />}
      {matches.data?.items.length === 0 && <EmptyState title="Матчей не найдено" description="Измените или сбросьте фильтры." />}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {matches.data?.items.map((match) => <MatchCard key={match.id} match={toMatchCard(match)} href={`/matches/${match.id}`} />)}
      </div>
      {meta && meta.totalPages > 1 && (
        <nav aria-label="Страницы" className="flex items-center justify-center gap-3">
          <Button variant="outline" disabled={meta.page <= 1} onClick={() => update({ page: String(meta.page - 1) })}>Назад</Button>
          <span className="text-sm tabular-nums text-muted-foreground">{meta.page} из {meta.totalPages}</span>
          <Button variant="outline" disabled={meta.page >= meta.totalPages} onClick={() => update({ page: String(meta.page + 1) })}>Вперёд</Button>
        </nav>
      )}
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="flex min-w-0 flex-col gap-1.5 text-sm font-medium">
      {label}
      {children}
    </label>
  );
}
