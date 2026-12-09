import {
  CanActivate,
  Controller,
  ExecutionContext,
  Get,
  Injectable,
  Module,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { NestFactory, Reflector } from '@nestjs/core';
import request from 'supertest';

const Roles = Reflector.createDecorator<string[]>();

@Injectable()
class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.get(Roles, context.getHandler());
    if (!roles) {
      return true;
    }

    const httpRequest = context.switchToHttp().getRequest<{ headers: Record<string, string | string[] | undefined> }>();
    const header = httpRequest.headers['x-roles'];
    const userRoles = (Array.isArray(header) ? header.join(',') : (header ?? '')).split(',').filter(Boolean);

    return roles.some((role: string) => userRoles.includes(role));
  }
}

@Injectable()
class UnauthorizedGuard implements CanActivate {
  canActivate(): boolean {
    throw new UnauthorizedException();
  }
}

@Controller('secure')
class SecureController {
  @Get('admin')
  @Roles(['admin'])
  @UseGuards(RolesGuard)
  admin(): { ok: boolean } {
    return { ok: true };
  }

  @Get('public')
  @UseGuards(RolesGuard)
  publicRoute(): { ok: boolean } {
    return { ok: true };
  }

  @Get('custom-error')
  @UseGuards(UnauthorizedGuard)
  customError(): { ok: boolean } {
    return { ok: true };
  }
}

@Module({ controllers: [SecureController] })
class AppModule {}

describe('综合串联：RolesGuard 角色校验与守卫抛错交由异常过滤器处理', () => {
  it('请求头缺少所需角色或角色不足时会被拦截，返回默认 403 响应', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/secure/admin').expect(403).expect({
        statusCode: 403,
        message: 'Forbidden resource',
        error: 'Forbidden',
      });
    } finally {
      await app.close();
    }
  });

  it('当前路由未配置角色元数据时，守卫会直接放行并返回 200', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/secure/public').expect(200).expect({ ok: true });
    } finally {
      await app.close();
    }
  });

  it('请求头 x-roles 携带匹配的角色时，守卫会放行并返回 200', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/secure/admin').set('x-roles', 'admin').expect(200).expect({ ok: true });
    } finally {
      await app.close();
    }
  });

  it('守卫中抛出 UnauthorizedException 时会交由异常过滤器层处理，返回 401 状态码和未授权响应', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/secure/custom-error').expect(401).expect({
        statusCode: 401,
        message: 'Unauthorized',
      });
    } finally {
      await app.close();
    }
  });
});
