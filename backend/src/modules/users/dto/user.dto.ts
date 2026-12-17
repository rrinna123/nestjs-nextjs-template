import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '@common/http/pagination.js';
import { DisplayNameField } from '@common/validation/fields.js';
import type { User } from '../entities/user.entity.js';
import { UserRole, UserStatus } from '../user.enums.js';

/** Профиль для ответов API: без хеша пароля и внутренних полей. */
export class UserDto {
  @ApiProperty({ format: 'uuid' }) id: string;
  @ApiProperty() email: string;
  @ApiProperty({ type: String, nullable: true }) displayName: string | null;
  @ApiProperty({ enum: UserRole }) role: UserRole;
  @ApiProperty({ enum: UserStatus }) status: UserStatus;
  @ApiProperty() createdAt: Date;
}

export class UpdateProfileDto {
  @DisplayNameField() displayName: string;
}

export class UsersQueryDto extends PaginationQueryDto {
  @ApiProperty({ enum: UserStatus, required: false })
  @IsOptional()
  @IsIn(Object.values(UserStatus), { message: 'Неизвестный статус пользователя' })
  status?: UserStatus;
}

export function toUserDto({ id, email, displayName, role, status, createdAt }: User): UserDto {
  return { id, email, displayName, role, status, createdAt };
}
