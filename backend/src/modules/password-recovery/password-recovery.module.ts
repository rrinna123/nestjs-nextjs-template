import { Module } from '@nestjs/common';
import { MailModule } from '@modules/mail/mail.module.js';
import { OneTimeTokensModule } from '@modules/one-time-tokens/one-time-tokens.module.js';
import { SessionsModule } from '@modules/sessions/sessions.module.js';
import { UsersModule } from '@modules/users/users.module.js';
import { PasswordResetService } from './password-reset.service.js';

@Module({
  imports: [UsersModule, OneTimeTokensModule, SessionsModule, MailModule],
  providers: [PasswordResetService],
  exports: [PasswordResetService],
})
export class PasswordRecoveryModule {}
