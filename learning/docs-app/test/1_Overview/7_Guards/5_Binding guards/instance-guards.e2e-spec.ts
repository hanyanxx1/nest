import { CanActivate, Controller, ExecutionContext, Get, Injectable, Module, UseGuards } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';

@Injectable()
class DenyGuard implements CanActivate {
  canActivate(_context: ExecutionContext): boolean {
    return false;
  }
}

@Controller('instance-guarded')
class InstanceGuardedController {
  @Get()
  @UseGuards(new DenyGuard())
  guarded(): { ok: boolean } {
    return { ok: true };
  }
}

@Module({ controllers: [InstanceGuardedController] })
class AppModule {}

describe('Binding guards：@UseGuards 就地实例', () => {
  it('传入 Guard 实例时直接使用该实例并拦截请求', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/instance-guarded').expect(403).expect({
        statusCode: 403,
        message: 'Forbidden resource',
        error: 'Forbidden',
      });
    } finally {
      await app.close();
    }
  });
});
