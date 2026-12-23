"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { PageHeader } from "@/components/layout/page-header";
import { EmptyState, ErrorState, LoadingState } from "@/components/layout/state-views";
import { TeamCrest } from "@/components/sport/team-crest";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { useApi } from "@/hooks/use-api";
import type { Competition, Page, TeamListItem } from "@/lib/api/types";
import { plural } from "@/lib/format";

export function TeamsView() {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [competitionId, setCompetitionId] = useState("");
  const [page, setPage] = useState(1);
  const competitions = useApi<Page<Competition>>("/competitions?limit=100");

  // Запрос уходит, когда пользователь перестал печатать.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQuery(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  const params = new URLSearchParams({ limit: "24", page: String(page) });
  if (query) params.set("search", query);
  if (competitionId) params.set("competitionId", competitionId);
  const teams = useApi<Page<TeamListItem>>(`/teams?${params}`);
  const meta = teams.data?.meta;

  return (
    <div className="space-y-6">
      <PageHeader title="Команды" description="Клубы, сыгравшие хотя бы один матч в базе." />
      <div className="grid gap-3 sm:grid-cols-[1fr_16rem]" role="search">
        <Input label="Поиск по названию" placeholder="Например, Ajax" value={search} onChange={(e) => setSearch(e.target.value)} />
        <label className="flex flex-col gap-1.5 text-sm font-medium">
          Соревнование
          <Select value={competitionId} onChange={(e) => { setCompetitionId(e.target.value); setPage(1); }}>
            <option value="">Все</option>
            {competitions.data?.items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </Select>
        </label>
      </div>
      <p className="min-h-5 text-sm text-muted-foreground" aria-live="polite">
        {meta && `Найдено: ${plural(meta.total, "команда", "команды", "команд")}`}
      </p>
      {teams.loading && <LoadingState />}
      {teams.error && <ErrorState description={teams.error.message} onRetry={teams.reload} />}
      {teams.data?.items.length === 0 && <EmptyState title="Команды не найдены" description="Измените запрос или соревнование." />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {teams.data?.items.map((team) => (
          <Link key={team.id} href={`/teams/${team.id}`} className="rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <Card className="h-full flex-row items-center gap-3 p-4 transition-shadow hover:shadow-pop">
              <TeamCrest team={team} size="md" />
              <div className="min-w-0">
                <p className="truncate font-semibold">{team.name}</p>
                <p className="truncate text-xs text-muted-foreground">
                  {team.country} · {plural(team.played, "матч", "матча", "матчей")}
                </p>
              </div>
            </Card>
          </Link>
        ))}
      </div>
      {meta && meta.totalPages > 1 && (
        <nav aria-label="Страницы" className="flex items-center justify-center gap-3">
          <Button variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</Button>
          <span className="text-sm tabular-nums text-muted-foreground">{page} из {meta.totalPages}</span>
          <Button variant="outline" disabled={page >= meta.totalPages} onClick={() => setPage(page + 1)}>Вперёд</Button>
        </nav>
      )}
    </div>
  );
}
