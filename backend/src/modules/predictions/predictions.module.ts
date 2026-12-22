import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { Match } from '@modules/matches/match.entities.js';
import { HistoryService } from './history.service.js';
import { MlClientService } from './ml-client.service.js';
import { ModelVersionsService } from './model-versions.service.js';
import { ModelVersion, Prediction, PredictionRun } from './prediction.entities.js';
import { ModelsController, PredictionsController } from './predictions.controller.js';
import { PredictionsService } from './predictions.service.js';

@Module({
  imports: [TypeOrmModule.forFeature([ModelVersion, PredictionRun, Prediction, Match])],
  controllers: [PredictionsController, ModelsController],
  providers: [PredictionsService, ModelVersionsService, MlClientService, HistoryService],
  exports: [PredictionsService, ModelVersionsService, HistoryService],
})
export class PredictionsModule {}
