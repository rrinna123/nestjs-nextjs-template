import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { DisplayNameField, EmailField, NewPasswordField, OneTimeTokenField } from '@common/validation/fields.js';
import { UserDto } from '@modules/users/dto/user.dto.js';

export class RegisterDto {
  @DisplayNameField() displayName: string;
  @EmailField() email: string;
  @NewPasswordField() password: string;

  @ApiProperty({ description: 'Согласие с условиями и политикой конфиденциальности', example: true })
  @Equals(true, { message: 'Нужно принять условия использования и политику конфиденциальности' })
  acceptTerms: boolean;
}

export class LoginDto {
  @EmailField() email: string;

  @ApiProperty()
  @MaxLength(128, { message: 'Пароль слишком длинный' })
  @IsNotEmpty({ message: 'Введите пароль' })
  @IsString({ message: 'Введите пароль' })
  password: string;

  @ApiProperty({ required: false, default: false, description: 'Сохранить вход после закрытия браузера' })
  @IsOptional()
  @IsBoolean({ message: 'rememberMe должен быть true или false' })
  rememberMe: boolean = false;
}

export class EmailDto {
  @EmailField() email: string;
}

export class TokenDto {
  @OneTimeTokenField() token: string;
}

export class ResetPasswordDto extends TokenDto {
  @NewPasswordField() password: string;
}

export class AcceptInvitationDto extends ResetPasswordDto {
  @DisplayNameField() displayName: string;
}

export class ChangePasswordDto {
  @ApiProperty()
  @MaxLength(128, { message: 'Пароль слишком длинный' })
  @IsNotEmpty({ message: 'Введите текущий пароль' })
  @IsString({ message: 'Введите текущий пароль' })
  currentPassword: string;

  @NewPasswordField() newPassword: string;
}

export class AuthResponseDto {
  @ApiProperty({ description: 'JWT. Хранить только в памяти приложения' }) accessToken: string;
  @ApiProperty({ description: 'Срок действия в секундах', example: 900 }) expiresIn: number;
  @ApiProperty({ type: UserDto }) user: UserDto;
}

export class MessageDto {
  @ApiProperty() message: string;
}

export class AuthSettingsDto {
  @ApiProperty() registrationEnabled: boolean;
}

export class SessionDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty({ type: String, nullable: true }) userAgent: string | null;
  @ApiProperty() startedAt: Date;
  @ApiProperty() lastUsedAt: Date;
  @ApiProperty() expiresAt: Date;
  @ApiProperty({ description: 'Сессия, из которой сделан запрос' }) isCurrent: boolean;
}
