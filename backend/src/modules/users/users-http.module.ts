import { Module } from '@nestjs/common';
import { InvitationsModule } from '@modules/invitations/invitations.module.js';
import { SessionsModule } from '@modules/sessions/sessions.module.js';
import { UsersAdminService } from './users-admin.service.js';
import { UsersController } from './users.controller.js';
import { UsersModule } from './users.module.js';

@Module({
  imports: [UsersModule, SessionsModule, InvitationsModule],
  controllers: [UsersController],
  providers: [UsersAdminService],
})
export class UsersHttpModule {}
