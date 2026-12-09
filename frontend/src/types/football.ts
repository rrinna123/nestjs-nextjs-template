export type MatchStatus = "scheduled" | "live" | "finished" | "postponed";

export interface TeamShort {
  id: number;
  name: string;
  shortName: string;
  logoUrl?: string | null;
}

export interface MatchCardData {
  id: number;
  homeTeam: TeamShort;
  awayTeam: TeamShort;
  homeScore: number | null;
  awayScore: number | null;
  status: MatchStatus;
  kickoff: string;   // ISO-дата
  minute?: number;   // для live
  competition?: string;
}

export interface StandingRow {
  position: number;
  team: TeamShort;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  goalsFor: number;
  goalsAgainst: number;
  points: number;
}