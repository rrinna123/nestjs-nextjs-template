import type { MatchInfo } from "@/lib/api/types";
import type { MatchCardData } from "@/types/football";

export function toMatchCard(match: MatchInfo): MatchCardData {
  return {
    ...match,
    kickoff: match.kickoffAt,
    competition: [match.competition.name, match.matchday && `тур ${match.matchday}`].filter(Boolean).join(", "),
  };
}
