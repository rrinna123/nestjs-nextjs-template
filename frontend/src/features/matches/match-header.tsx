import Link from "next/link";
import { MatchStatusBadge } from "@/components/sport/match-status-badge";
import { Score } from "@/components/sport/score";
import { TeamCrest } from "@/components/sport/team-crest";
import { Card } from "@/components/ui/card";
import type { MatchDetails } from "@/lib/api/types";
import { formatDate, formatDateTime } from "@/lib/format";
import type { TeamShort } from "@/types/football";

export function MatchHeader({ match }: { match: MatchDetails }) {
  const details = [match.competition.name, `сезон ${match.season.name}`, match.matchday && `тур ${match.matchday}`].filter(Boolean).join(" · ");
  const isFinished = match.status === "finished";
  return (
    <Card className="gap-0 p-5 sm:p-8">
      <h1 className="sr-only">{match.homeTeam.name} — {match.awayTeam.name}</h1>
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
        <span>{details}</span>
        <MatchStatusBadge {...match} />
      </div>
      <div className="my-6 grid grid-cols-[1fr_auto_1fr] items-start gap-3 sm:gap-8">
        <Team team={match.homeTeam} role="Хозяева" />
        <div className="flex min-h-16 flex-col items-center justify-center">
          {isFinished ? (
            <>
              <Score home={match.homeScore} away={match.awayScore} />
              {match.homeScoreHt !== null && (
                <p className="mt-1 text-xs text-muted-foreground">1-й тайм {match.homeScoreHt} : {match.awayScoreHt}</p>
              )}
            </>
          ) : (
            <span className="text-lg font-semibold text-muted-foreground">против</span>
          )}
        </div>
        <Team team={match.awayTeam} role="Гости" />
      </div>
      <dl className="flex flex-wrap justify-center gap-x-8 gap-y-2 border-t pt-4 text-sm">
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Начало</dt>
          <dd>{match.kickoffAt ? formatDateTime(match.kickoffAt) : `${formatDate(match.matchDate)}, время неизвестно`}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted-foreground">Стадион</dt>
          <dd>{match.venue ?? "Нет данных"}</dd>
        </div>
      </dl>
    </Card>
  );
}

function Team({ team, role }: { team: TeamShort; role: string }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-2 text-center">
      <TeamCrest team={team} size="lg" />
      <Link href={`/teams/${team.id}`} className="text-sm font-semibold hover:text-primary hover:underline sm:text-lg">{team.name}</Link>
      <p className="text-xs text-muted-foreground">{role}</p>
    </div>
  );
}
