import Link from "next/link";
import { MatchCard } from "@/components/sport/match-card";
import { StandingsTable } from "@/components/sport/standings-table";
import { StatBlock } from "@/components/sport/stat-block";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/layout/page-header";
import { overviewStats, recentMatches, topStandings } from "@/lib/overview-data";

export function OverviewDashboard() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Обзор"
        description="Основные показатели футбольного сезона и последние матчи."
        actions={
          <Link
            href="/ui-kit"
            className="inline-flex h-10 items-center justify-center rounded-md border border-border bg-card px-4 text-sm font-medium transition-colors hover:bg-muted"
          >
            Открыть UI Kit
          </Link>
        }
      />

      <section aria-label="Основные показатели" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {overviewStats.map((item) => (
          <StatBlock key={item.label} label={item.label} value={item.value} hint={item.hint} />
        ))}
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Последние матчи</h2>
          <Link href="/matches" className="text-sm font-medium text-primary hover:underline">Все матчи</Link>
        </div>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {recentMatches.map((match) => <MatchCard key={match.id} match={match} />)}
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-xl font-semibold">Турнирная таблица</h2>
          <Link href="/competitions" className="text-sm font-medium text-primary hover:underline">Все соревнования</Link>
        </div>
        <StandingsTable rows={topStandings} />
      </section>

      <Card className="p-5">
        <h2 className="font-semibold">О проекте</h2>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Football Stats — интерфейс для просмотра футбольных матчей, команд,
          соревнований и статистики. Сейчас отображаются демонстрационные данные;
          подключение реальной базы и API выполняется отдельно.
        </p>
      </Card>
    </div>
  );
}
