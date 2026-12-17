import Link from "next/link";
import { Card } from "@/components/ui/card";
import { formatDate, formatDateTime } from "@/lib/format";
import type { MatchCardData } from "@/types/football";
import { MatchStatusBadge } from "./match-status-badge";
import { Score } from "./score";
import { TeamCrest } from "./team-crest";

export function MatchCard({ match, href }: { match: MatchCardData; href?: string }) {
  const date = match.kickoff ? formatDateTime(match.kickoff) : match.matchDate ? formatDate(match.matchDate) : null;
  const card = (
    <Card className="h-full gap-0 p-4 transition-shadow hover:shadow-pop">
      <div className="mb-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">{match.competition}</span>
        <MatchStatusBadge {...match} />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-start gap-3">
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamCrest team={match.homeTeam} size="lg" />
          <span className="text-sm font-medium">{match.homeTeam.name}</span>
        </div>
        <div className="flex h-16 items-center">
          <Score home={match.homeScore} away={match.awayScore} live={match.status === "live"} />
        </div>
        <div className="flex min-w-0 flex-col items-center gap-2 text-center">
          <TeamCrest team={match.awayTeam} size="lg" />
          <span className="text-sm font-medium">{match.awayTeam.name}</span>
        </div>
      </div>
      {date && <p className="mt-auto pt-3 text-center text-xs text-muted-foreground">{date}</p>}
    </Card>
  );
  if (!href) return card;
  return (
    <Link href={href} className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
      {card}
    </Link>
  );
}
