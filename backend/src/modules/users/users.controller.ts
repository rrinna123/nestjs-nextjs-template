import { Body, Controller, Get, Param, ParseUUIDPipe, Patch, Post, Query, Req } from '@nestjs/common';
import { ApiBearerAuth, ApiCreatedResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request } from 'express';
import { ApiPage } from '@common/http/api-page.decorator.js';
import { getRequestMeta } from '@common/http/request-meta.js';
import { type AuthUser, CurrentUser, Roles } from '@modules/authorization/authorization.decorators.js';
import { InvitationsService } from '@modules/invitations/invitations.service.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { toUserDto, UpdateProfileDto, UserDto, UsersQueryDto } from './dto/user.dto.js';
import { UserRole } from './user.enums.js';
import { UsersAdminService } from './users-admin.service.js';
import { UsersService } from './users.service.js';

@ApiTags('Пользователи')
@ApiBearerAuth()
@Controller('users')
export class UsersController {
  constructor(
    private readonly users: UsersService,
    private readonly admin: UsersAdminService,
    private readonly invitations: InvitationsService,
  ) {}

  @Patch('me')
  @ApiOperation({ summary: 'Изменить своё имя' })
  @ApiOkResponse({ type: UserDto })
  async updateProfile(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto): Promise<UserDto> {
    return toUserDto(await this.users.update(user.id, { displayName: dto.displayName }));
  }

  @Get()
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Список пользователей (admin)' })
  @ApiPage(UserDto)
  findAll(@Query() query: UsersQueryDto) {
    return this.users.findAll(query);
  }

  @Post('invitations')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Пригласить пользователя по email (admin)' })
  @ApiCreatedResponse({ type: UserDto })
  async invite(@Body() dto: CreateUserDto, @CurrentUser() user: AuthUser, @Req() request: Request): Promise<UserDto> {
    return toUserDto(await this.invitations.invite(dto, user.id, getRequestMeta(request)));
  }

  @Patch(':id')
  @Roles(UserRole.Admin)
  @ApiOperation({ summary: 'Изменить роль или заблокировать (admin)' })
  @ApiOkResponse({ type: UserDto })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
    @CurrentUser() user: AuthUser,
    @Req() request: Request,
  ): Promise<UserDto> {
    return toUserDto(await this.admin.update(id, dto, user.id, getRequestMeta(request)));
  }
}
