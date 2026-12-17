import { Module } from '@nestjs/common';
import { MailModule } from '@modules/mail/mail.module.js';
import { OneTimeTokensModule } from '@modules/one-time-tokens/one-time-tokens.module.js';
import { UsersModule } from '@modules/users/users.module.js';
import { EmailVerificationService } from './email-verification.service.js';

@Module({
  imports: [UsersModule, OneTimeTokensModule, MailModule],
  providers: [EmailVerificationService],
  exports: [EmailVerificationService],
})
export class EmailVerificationModule {}
