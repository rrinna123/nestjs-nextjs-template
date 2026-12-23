import { Module } from '@nestjs/common';
import { MatchesModule } from '@modules/matches/matches.module.js';
import { StatisticsController } from './statistics.controller.js';
import { StatisticsService } from './statistics.service.js';

@Module({ imports: [MatchesModule], controllers: [StatisticsController], providers: [StatisticsService] })
export class StatisticsModule {}
