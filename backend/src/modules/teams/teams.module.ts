import { Module } from '@nestjs/common';
import { CompetitionsModule } from '@modules/competitions/competitions.module.js';
import { MatchesModule } from '@modules/matches/matches.module.js';
import { TeamsController } from './teams.controller.js';
import { TeamsService } from './teams.service.js';

@Module({
  imports: [MatchesModule, CompetitionsModule],
  controllers: [TeamsController],
  providers: [TeamsService],
})
export class TeamsModule {}
