import { Controller, Get, Module, Query, StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';

const numericQuerySchema = {
  '~standard': {
    version: 1,
    vendor: 'learning',
    validate(value: unknown) {
      if (typeof value !== 'string' || !/^\d+$/.test(value)) {
        return { issues: [{ message: 'id must be numeric' }] };
      }

      return { value };
    },
  },
};

@Controller('query-items')
class QueryItemsController {
  @Get()
  find(@Query('id', { schema: numericQuerySchema, pipes: [StandardSchemaValidationPipe] }) id: string): { id: string } {
    return { id };
  }
}

@Controller('invalid-schema')
class InvalidSchemaController {
  @Get()
  find(@Query('id', { schema: { broken: true }, pipes: [StandardSchemaValidationPipe] }) id: string): { id: string } {
    return { id };
  }
}

@Module({ controllers: [QueryItemsController, InvalidSchemaController] })
class AppModule {}

describe('基于 Schema 的参数校验：Query 参数校验与非法 schema 兜底', () => {
  it('Query 参数符合 schema 校验规则时通过验证，返回 200 状态码和原参数值', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/query-items?id=7').expect(200).expect({ id: '7' });
    } finally {
      await app.close();
    }
  });

  it('Query 参数不符合 schema 校验规则时返回 400 状态码和 issues 错误信息', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer())
        .get('/query-items?id=abc')
        .expect(400)
        .expect({
          statusCode: 400,
          message: ['id must be numeric'],
          error: 'Bad Request',
        });
    } finally {
      await app.close();
    }
  });

  it('传入不符合 Standard Schema 规范的对象时会抛出异常，由默认兜底返回 500 内部服务器错误', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer()).get('/invalid-schema?id=7').expect(500).expect({
        statusCode: 500,
        message: 'Internal server error',
      });
    } finally {
      await app.close();
    }
  });
});
