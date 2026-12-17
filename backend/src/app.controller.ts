import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Public } from '@modules/authorization/authorization.decorators.js';
import { AppService } from './app.service.js';

@ApiTags('Состояние сервиса')
@Controller('health')
export class AppController {
  constructor(private readonly appService: AppService) {}

  @Public()
  @Get()
  @ApiOperation({ summary: 'Проверка API и подключения к базе' })
  check() {
    return this.appService.checkHealth();
  }
}
