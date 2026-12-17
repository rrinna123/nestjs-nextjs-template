import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { EmailField } from '@common/validation/fields.js';
import { UserRole } from '../user.enums.js';

/** Администратор создаёт аккаунт приглашением: пароль человек задаёт сам. */
export class CreateUserDto {
  @EmailField() email: string;

  @ApiProperty({ enum: UserRole, default: UserRole.User, required: false })
  @IsOptional()
  @IsIn(Object.values(UserRole), { message: 'Роль должна быть admin или user' })
  role: UserRole = UserRole.User;
}
