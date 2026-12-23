import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { SecurityModule } from '@common/security/security.module.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { DatabaseModule } from '@database/database.module.js';
import { AuditLogModule } from '@modules/audit/audit-log.module.js';
import { AuthModule } from '@modules/auth/auth.module.js';
import { JwtAuthGuard } from '@modules/auth/jwt-auth.guard.js';
import { RolesGuard } from '@modules/authorization/roles.guard.js';
import { CompetitionsModule } from '@modules/competitions/competitions.module.js';
import { ImportsModule } from '@modules/imports/imports.module.js';
import { MatchesModule } from '@modules/matches/matches.module.js';
import { StatisticsModule } from '@modules/statistics/statistics.module.js';
import { TeamsModule } from '@modules/teams/teams.module.js';
import { PredictionsModule } from '@modules/predictions/predictions.module.js';
import { OverviewModule } from '@modules/overview/overview.module.js';
import { UsersHttpModule } from '@modules/users/users-http.module.js';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, cache: true, load: [appConfig] }),
    ThrottlerModule.forRootAsync({
      inject: [appConfig.KEY],
      useFactory: (config: AppConfigType) => ({
        throttlers: [{ ttl: 60_000, limit: 300 }],
        skipIf: () => !config.auth.rateLimitEnabled,
      }),
    }),
    DatabaseModule, SecurityModule, AuditLogModule,
    AuthModule, UsersHttpModule,
    CompetitionsModule, MatchesModule, OverviewModule, ImportsModule, PredictionsModule, TeamsModule, StatisticsModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    // Порядок важен: сначала лимит запросов, затем вход, затем роль.
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard },
    { provide: APP_GUARD, useClass: RolesGuard },
  ],
})
export class AppModule {}
