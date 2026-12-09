import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Score } from "./score";
import { TeamCrest } from "./team-crest";
import type { MatchCardData } from "@/types/football";

function StatusBadge({ m }: { m: MatchCardData }) {
  if (m.status === "live") return <Badge variant="live">LIVE {m.minute}′</Badge>;
  if (m.status === "finished") return <Badge>Завершён</Badge>;
  if (m.status === "postponed") return <Badge variant="warning">Перенесён</Badge>;
  return <Badge variant="primary">{new Date(m.kickoff).toLocaleString("ru-RU", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" })}</Badge>;
}

export function MatchCard({ match }: { match: MatchCardData }) {
  return (
    <Card className="p-4 transition-shadow hover:shadow-pop">
      <div className="mb-3 flex items-center justify-between text-xs text-muted-foreground">
        <span>{match.competition}</span>
        <StatusBadge m={match} />
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        <div className="flex flex-col items-center gap-2 text-center">
          <TeamCrest team={match.homeTeam} size="lg" />
          <span className="text-sm font-medium">{match.homeTeam.name}</span>
        </div>
        <Score home={match.homeScore} away={match.awayScore} live={match.status === "live"} />
        <div className="flex flex-col items-center gap-2 text-center">
          <TeamCrest team={match.awayTeam} size="lg" />
          <span className="text-sm font-medium">{match.awayTeam.name}</span>
        </div>
      </div>
    </Card>
  );
}