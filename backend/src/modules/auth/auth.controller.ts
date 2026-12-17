import { Body, Controller, Delete, Get, HttpCode, HttpStatus, Inject, Param, ParseUUIDPipe, Post, Req, Res, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth, ApiConflictResponse, ApiCookieAuth, ApiCreatedResponse, ApiForbiddenResponse, ApiHeader,
  ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags, ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import type { Request, Response } from 'express';
import { ApiError } from '@common/http/api-error.js';
import { getRequestMeta } from '@common/http/request-meta.js';
import { appConfig, type AppConfigType } from '@config/app.config.js';
import { AuditAction } from '@modules/audit/audit-log.entity.js';
import { AuditService } from '@modules/audit/audit.service.js';
import { type AuthUser, CurrentUser, Public } from '@modules/authorization/authorization.decorators.js';
import { EmailVerificationService } from '@modules/email-verification/email-verification.service.js';
import { InvitationsService } from '@modules/invitations/invitations.service.js';
import { PasswordResetService } from '@modules/password-recovery/password-reset.service.js';
import { type IssuedSession, SessionsService } from '@modules/sessions/sessions.service.js';
import { toUserDto, UserDto } from '@modules/users/dto/user.dto.js';
import type { User } from '@modules/users/entities/user.entity.js';
import { AccessTokenService } from './access-token.service.js';
import { CSRF_HEADER, CSRF_HEADER_VALUE, CsrfGuard } from './csrf.guard.js';
import {
  AcceptInvitationDto, AuthResponseDto, AuthSettingsDto, ChangePasswordDto, EmailDto, LoginDto,
  MessageDto, RegisterDto, ResetPasswordDto, SessionDto, TokenDto,
} from './dto/auth.dto.js';
import { LoginService } from './login.service.js';
import { RefreshCookieService } from './refresh-cookie.service.js';
import { RegistrationService } from './registration.service.js';
import { TokenRefreshService } from './token-refresh.service.js';

const MINUTE = 60_000;
const perMinute = (limit: number) => Throttle({ default: { limit, ttl: MINUTE } });
const CsrfHeader = () => ApiHeader({ name: CSRF_HEADER, required: true, schema: { default: CSRF_HEADER_VALUE } });

/** Только HTTP: cookie, коды ответов и вызов сценария. Логика живёт в сервисах. */
@ApiTags('Авторизация')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly registration: RegistrationService,
    private readonly loginService: LoginService,
    private readonly tokenRefresh: TokenRefreshService,
    private readonly emailVerification: EmailVerificationService,
    private readonly passwordReset: PasswordResetService,
    private readonly invitations: InvitationsService,
    private readonly sessions: SessionsService,
    private readonly accessTokens: AccessTokenService,
    private readonly cookie: RefreshCookieService,
    private readonly audit: AuditService,
    @Inject(appConfig.KEY) private readonly config: AppConfigType,
  ) {}

  @Public()
  @Get('settings')
  @ApiOperation({ summary: 'Открыта ли публичная регистрация' })
  @ApiOkResponse({ type: AuthSettingsDto })
  settings(): AuthSettingsDto {
    return { registrationEnabled: this.config.auth.registrationEnabled };
  }

  @Public()
  @perMinute(5)
  @Post('register')
  @ApiOperation({ summary: 'Создать аккаунт и отправить письмо подтверждения' })
  @ApiCreatedResponse({ type: MessageDto })
  @ApiConflictResponse({ description: 'EMAIL_TAKEN' })
  @ApiForbiddenResponse({ description: 'REGISTRATION_DISABLED' })
  async register(@Body() dto: RegisterDto, @Req() request: Request): Promise<MessageDto> {
    await this.registration.register(dto, getRequestMeta(request));
    return { message: 'Аккаунт создан. Подтвердите email по ссылке из письма' };
  }

  @Public()
  @perMinute(10)
  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Войти', description: 'Refresh-токен устанавливается в HttpOnly-cookie и в JSON не возвращается.' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'INVALID_CREDENTIALS' })
  @ApiForbiddenResponse({ description: 'EMAIL_NOT_VERIFIED или ACCOUNT_BLOCKED' })
  async login(@Body() dto: LoginDto, @Req() request: Request, @Res({ passthrough: true }) response: Response) {
    return this.respond(response, await this.loginService.login(dto, getRequestMeta(request)));
  }

  @Public()
  @UseGuards(CsrfGuard)
  @perMinute(30)
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiCookieAuth()
  @CsrfHeader()
  @ApiOperation({ summary: 'Обновить пару токенов по refresh-cookie' })
  @ApiOkResponse({ type: AuthResponseDto })
  @ApiUnauthorizedResponse({ description: 'SESSION_EXPIRED' })
  async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
    try {
      return await this.respond(response, await this.tokenRefresh.refresh(this.cookie.read(request), getRequestMeta(request)));
    } catch (error) {
      if (error instanceof ApiError) this.cookie.clear(response);
      throw error;
    }
  }

  @Public()
  @UseGuards(CsrfGuard)
  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiCookieAuth()
  @CsrfHeader()
  @ApiOperation({ summary: 'Завершить текущую сессию' })
  @ApiNoContentResponse()
  async logout(@Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const token = this.cookie.read(request);
    const userId = token && (await this.sessions.revokeByToken(token));
    this.cookie.clear(response);
    if (userId) await this.audit.record(AuditAction.Logout, userId, getRequestMeta(request));
  }

  @Post('logout-all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Завершить все сессии пользователя' })
  @ApiNoContentResponse()
  async logoutAll(@CurrentUser() user: AuthUser, @Req() request: Request, @Res({ passthrough: true }) response: Response): Promise<void> {
    const count = await this.sessions.revokeAll(user.id);
    this.cookie.clear(response);
    await this.audit.record(AuditAction.SessionsRevoked, user.id, getRequestMeta(request), { count });
  }

  @Get('me')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Профиль текущего пользователя' })
  @ApiOkResponse({ type: UserDto })
  me(@CurrentUser() user: AuthUser): UserDto {
    return toUserDto(user);
  }

  @Public()
  @perMinute(10)
  @Post('email/verify')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Подтвердить email одноразовым токеном' })
  @ApiOkResponse({ type: MessageDto })
  async verifyEmail(@Body() { token }: TokenDto, @Req() request: Request): Promise<MessageDto> {
    await this.emailVerification.verify(token, getRequestMeta(request));
    return { message: 'Email подтверждён' };
  }

  @Public()
  @perMinute(5)
  @Post('email/resend')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Повторить письмо подтверждения', description: 'Ответ не зависит от того, есть ли такой аккаунт.' })
  @ApiOkResponse({ type: MessageDto })
  async resendEmail(@Body() { email }: EmailDto): Promise<MessageDto> {
    await this.emailVerification.resend(email);
    return { message: 'Если адрес ожидает подтверждения, мы отправили новое письмо' };
  }

  @Public()
  @perMinute(5)
  @Post('password/forgot')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Запросить сброс пароля', description: 'Ответ не зависит от того, есть ли такой аккаунт.' })
  @ApiOkResponse({ type: MessageDto })
  async forgotPassword(@Body() { email }: EmailDto, @Req() request: Request): Promise<MessageDto> {
    await this.passwordReset.request(email, getRequestMeta(request));
    return { message: 'Если такой аккаунт есть, мы отправили инструкцию на почту' };
  }

  @Public()
  @perMinute(5)
  @Post('password/reset')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Задать новый пароль по токену из письма', description: 'Все сессии пользователя завершаются.' })
  @ApiOkResponse({ type: MessageDto })
  async resetPassword(@Body() dto: ResetPasswordDto, @Req() request: Request): Promise<MessageDto> {
    await this.passwordReset.reset(dto.token, dto.password, getRequestMeta(request));
    return { message: 'Пароль изменён. Войдите с новым паролем' };
  }

  @perMinute(5)
  @Post('password/change')
  @HttpCode(HttpStatus.OK)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Сменить пароль, зная текущий', description: 'Остальные сессии завершаются.' })
  @ApiOkResponse({ type: MessageDto })
  async changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto, @Req() request: Request): Promise<MessageDto> {
    await this.passwordReset.change(user, dto.currentPassword, dto.newPassword, getRequestMeta(request));
    return { message: 'Пароль изменён. Остальные сессии завершены' };
  }

  @Public()
  @perMinute(5)
  @Post('invitations/accept')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Принять приглашение администратора' })
  @ApiOkResponse({ type: MessageDto })
  async acceptInvitation(@Body() dto: AcceptInvitationDto, @Req() request: Request): Promise<MessageDto> {
    await this.invitations.accept(dto.token, dto.displayName, dto.password, getRequestMeta(request));
    return { message: 'Аккаунт создан. Теперь можно войти' };
  }

  @Get('sessions')
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Активные сессии пользователя' })
  @ApiOkResponse({ type: [SessionDto] })
  async findSessions(@CurrentUser() user: AuthUser): Promise<SessionDto[]> {
    const items = await this.sessions.findActive(user.id);
    return items.map((item) => ({ ...item, isCurrent: item.id === user.sessionId }));
  }

  @Delete('sessions/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiBearerAuth()
  @ApiOperation({ summary: 'Завершить выбранную сессию' })
  @ApiNoContentResponse()
  async revokeSession(@Param('id', ParseUUIDPipe) id: string, @CurrentUser() user: AuthUser, @Req() request: Request): Promise<void> {
    if (!(await this.sessions.revokeOwn(user.id, id))) {
      throw new ApiError(HttpStatus.NOT_FOUND, 'SESSION_NOT_FOUND', 'Сессия не найдена');
    }
    await this.audit.record(AuditAction.SessionsRevoked, user.id, getRequestMeta(request), { count: 1 });
  }

  private async respond(response: Response, { user, issued }: { user: User; issued: IssuedSession }): Promise<AuthResponseDto> {
    const access = await this.accessTokens.issue({ userId: user.id, sessionId: issued.session.familyId });
    this.cookie.write(response, issued);
    response.setHeader('Cache-Control', 'no-store');
    return { ...access, user: toUserDto(user) };
  }
}
