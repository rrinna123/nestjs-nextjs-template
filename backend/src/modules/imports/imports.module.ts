import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { FootballDataSource, ImportError, ImportJob } from './import.entities.js';
import { ImportsController } from './imports.controller.js';
import { ImportsService } from './imports.service.js';
import { MatchImporterService } from './match-importer.service.js';
import { OpenfootballLoader } from './openfootball/openfootball.loader.js';

@Module({
  imports: [TypeOrmModule.forFeature([FootballDataSource, ImportJob, ImportError])],
  controllers: [ImportsController],
  providers: [ImportsService, MatchImporterService, OpenfootballLoader],
  exports: [ImportsService],
})
export class ImportsModule {}
