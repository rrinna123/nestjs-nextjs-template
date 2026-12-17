export type MatchStatus = "scheduled" | "live" | "finished" | "postponed" | "cancelled";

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
  kickoff: string | null; // ISO-дата и время, null — время неизвестно
  matchDate?: string; // ГГГГ-ММ-ДД
  minute?: number; // для live
  competition?: string;
  awaitingResult?: boolean; // матч прошёл, результата в источнике ещё нет
  isAwarded?: boolean; // технический результат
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
