import type { MatchCardData } from "@/types/football";
import { Score } from "@/components/sport/score";
import { TeamCrest } from "@/components/sport/team-crest";

export function ResultRow({ match }: { match: MatchCardData }) {
  return (
    <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 rounded-lg border border-border bg-card p-3">
      <div className="flex items-center gap-2">
        <TeamCrest team={match.homeTeam} size="sm" />
        <span className="text-sm font-medium">{match.homeTeam.name}</span>
      </div>
      <Score home={match.homeScore} away={match.awayScore} live={match.status === "live"} />
      <div className="flex items-center justify-end gap-2">
        <span className="text-right text-sm font-medium">{match.awayTeam.name}</span>
        <TeamCrest team={match.awayTeam} size="sm" />
      </div>
    </div>
  );
}
