import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { EmailVerificationModule } from '@modules/email-verification/email-verification.module.js';
import { InvitationsModule } from '@modules/invitations/invitations.module.js';
import { MailModule } from '@modules/mail/mail.module.js';
import { OneTimeTokensModule } from '@modules/one-time-tokens/one-time-tokens.module.js';
import { PasswordRecoveryModule } from '@modules/password-recovery/password-recovery.module.js';
import { SessionsModule } from '@modules/sessions/sessions.module.js';
import { UsersModule } from '@modules/users/users.module.js';
import { AccessTokenService } from './access-token.service.js';
import { AuthController } from './auth.controller.js';
import { LoginService } from './login.service.js';
import { RefreshCookieService } from './refresh-cookie.service.js';
import { RegistrationService } from './registration.service.js';
import { TokenRefreshService } from './token-refresh.service.js';

@Module({
  imports: [
    JwtModule.register({}), UsersModule, SessionsModule, OneTimeTokensModule, MailModule,
    EmailVerificationModule, PasswordRecoveryModule, InvitationsModule,
  ],
  controllers: [AuthController],
  providers: [AccessTokenService, LoginService, RegistrationService, TokenRefreshService, RefreshCookieService],
  exports: [AccessTokenService, SessionsModule],
})
export class AuthModule {}
