import { ApiProperty } from '@nestjs/swagger';
import { MATCH_STATUSES, type Match, type MatchStatus, type Team } from '../match.entities.js';

export class TeamDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
  @ApiProperty({ example: 'SHA' }) shortName: string;
  @ApiProperty({ type: String, nullable: true }) logoUrl: string | null;
}

export class NamedRefDto {
  @ApiProperty() id: number;
  @ApiProperty() name: string;
}

export class MatchDto {
  @ApiProperty() id: number;
  @ApiProperty({ type: NamedRefDto }) competition: NamedRefDto;
  @ApiProperty({ type: NamedRefDto }) season: NamedRefDto;
  @ApiProperty({ type: Number, nullable: true }) matchday: number | null;
  @ApiProperty({ example: '2025-05-24' }) matchDate: string;
  @ApiProperty({ type: Date, nullable: true, description: 'null, если время неизвестно' }) kickoffAt: Date | null;
  @ApiProperty({ enum: MATCH_STATUSES }) status: MatchStatus;
  @ApiProperty({ description: 'Матч уже должен был закончиться, но источник ещё не дал результат' }) awaitingResult: boolean;
  @ApiProperty({ description: 'Технический результат' }) isAwarded: boolean;
  @ApiProperty({ type: String, nullable: true }) venue: string | null;
  @ApiProperty({ type: TeamDto }) homeTeam: TeamDto;
  @ApiProperty({ type: TeamDto }) awayTeam: TeamDto;
  @ApiProperty({ type: Number, nullable: true }) homeScore: number | null;
  @ApiProperty({ type: Number, nullable: true }) awayScore: number | null;
  @ApiProperty({ type: Number, nullable: true, description: 'Счёт после первого тайма' }) homeScoreHt: number | null;
  @ApiProperty({ type: Number, nullable: true }) awayScoreHt: number | null;
}

export class MatchDetailsDto extends MatchDto {
  @ApiProperty({ example: 'openfootball/europe' }) source: string;
  @ApiProperty() sourceMatchId: string;
  @ApiProperty() updatedAt: Date;
}

const MATCH_DURATION_MS = 3 * 60 * 60 * 1000;

export function toTeamDto(team: Team): TeamDto {
  return { id: team.id, name: team.name, shortName: team.shortName ?? team.name, logoUrl: team.logoUrl };
}

export function toMatchDto(match: Match, now = Date.now()): MatchDto {
  const { competition, season } = match.competitionSeason;
  const expectedEnd = match.kickoffAt
    ? match.kickoffAt.getTime() + MATCH_DURATION_MS
    : Date.parse(`${match.matchDate}T23:59:59Z`);
  return {
    id: match.id,
    competition: { id: competition.id, name: competition.name },
    season: { id: season.id, name: season.name },
    matchday: match.matchday,
    matchDate: match.matchDate,
    kickoffAt: match.kickoffAt,
    status: match.status,
    awaitingResult: match.status === 'scheduled' && expectedEnd < now,
    isAwarded: match.isAwarded,
    venue: match.venue,
    homeTeam: toTeamDto(match.homeTeam),
    awayTeam: toTeamDto(match.awayTeam),
    homeScore: match.homeScore,
    awayScore: match.awayScore,
    homeScoreHt: match.homeScoreHt,
    awayScoreHt: match.awayScoreHt,
  };
}
