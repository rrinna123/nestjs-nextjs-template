import type { DataSourceOptions } from 'typeorm';
import type { AppConfigType } from '@config/app.config.js';
import { AuditLog } from '@modules/audit/audit-log.entity.js';
import { OneTimeToken } from '@modules/one-time-tokens/one-time-token.entity.js';
import { RefreshSession } from '@modules/sessions/refresh-session.entity.js';
import { User } from '@modules/users/entities/user.entity.js';
import { Country, Competition, CompetitionSeason, Season } from '@modules/competitions/competition.entities.js';
import { Match, Team, TeamMatchStats } from '@modules/matches/match.entities.js';
import { FootballDataSource, ImportError, ImportJob } from '@modules/imports/import.entities.js';
import { CreateAuthTables1796860800000 } from './migrations/1796860800000-create-auth-tables.js';
import { CreateFootballTables1796947200000 } from './migrations/1796947200000-create-football-tables.js';

export function createDataSourceOptions(config: AppConfigType): DataSourceOptions {
  const { host, port, name, user, password, ssl } = config.database;
  return {
    type: 'postgres',
    host,
    port,
    database: name,
    username: user,
    password,
    ssl,
    connectTimeoutMS: 5_000,
    // Схему меняют только миграции.
    synchronize: false,
    entities: [
      User, RefreshSession, OneTimeToken, AuditLog,
      Country, Competition, Season, CompetitionSeason,
      Team, Match, TeamMatchStats,
      FootballDataSource, ImportJob, ImportError,
    ],
    migrations: [CreateAuthTables1796860800000, CreateFootballTables1796947200000],
  };
}
