import type { MatchCardData, StandingRow, TeamShort } from "@/types/football";

const t = (id: number, name: string, shortName: string): TeamShort => ({ id, name, shortName });
const dynamo = t(1, "Динамо Киев", "DYN");
const shakhtar = t(2, "Шахтёр Донецк", "SHA");
const zorya = t(3, "Заря Луганск", "ZOR");
const vorskla = t(4, "Ворскла", "VOR");

export const demoMatches: MatchCardData[] = [
  { id: 1, homeTeam: dynamo, awayTeam: shakhtar, homeScore: 2, awayScore: 1, status: "finished", kickoff: "2024-05-12T16:00:00Z", competition: "Премьер-лига" },
  { id: 2, homeTeam: zorya, awayTeam: vorskla, homeScore: 1, awayScore: 1, status: "live", minute: 67, kickoff: "2024-05-12T16:00:00Z", competition: "Премьер-лига" },
  { id: 3, homeTeam: shakhtar, awayTeam: zorya, homeScore: null, awayScore: null, status: "scheduled", kickoff: "2024-05-19T18:00:00Z", competition: "Премьер-лига" },
];

export const demoStandings: StandingRow[] = [
  { position: 1, team: shakhtar, played: 30, won: 22, drawn: 5, lost: 3, goalsFor: 64, goalsAgainst: 20, points: 71 },
  { position: 2, team: dynamo, played: 30, won: 21, drawn: 6, lost: 3, goalsFor: 60, goalsAgainst: 22, points: 69 },
  { position: 3, team: zorya, played: 30, won: 15, drawn: 7, lost: 8, goalsFor: 41, goalsAgainst: 33, points: 52 },
  { position: 4, team: vorskla, played: 30, won: 12, drawn: 8, lost: 10, goalsFor: 35, goalsAgainst: 37, points: 44 },
];