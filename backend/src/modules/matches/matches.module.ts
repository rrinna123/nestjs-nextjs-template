import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { MatchAnalyticsService } from './match-analytics.service.js';
import { Match, Team, TeamMatchStats } from './match.entities.js';
import { MatchesController } from './matches.controller.js';
import { MatchesService } from './matches.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([Match, Team, TeamMatchStats])],
  controllers: [MatchesController],
  providers: [MatchesService, MatchAnalyticsService],
  exports: [MatchesService],
})
export class MatchesModule {}
