import { ApiProperty } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { UserRole, UserStatus } from '../user.enums.js';

export class UpdateUserDto {
  @ApiProperty({ enum: UserRole, required: false })
  @IsOptional()
  @IsIn(Object.values(UserRole), { message: 'Роль должна быть admin или user' })
  role?: UserRole;

  @ApiProperty({ enum: [UserStatus.Active, UserStatus.Blocked], required: false })
  @IsOptional()
  @IsIn([UserStatus.Active, UserStatus.Blocked], { message: 'Статус должен быть active или blocked' })
  status?: UserStatus.Active | UserStatus.Blocked;
}
