import { Body, Controller, Module, Post, StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import request from 'supertest';

@Controller('schema-passthrough')
class SchemaPassthroughController {
  @Post()
  create(@Body(StandardSchemaValidationPipe) body: unknown): unknown {
    return body;
  }
}

@Module({ controllers: [SchemaPassthroughController] })
class AppModule {}

describe('基于 Schema 的参数校验：无 schema 时透传', () => {
  it('参数装饰器只绑定 StandardSchemaValidationPipe 时原样返回输入', async () => {
    const app = await NestFactory.create(AppModule);

    try {
      await app.init();

      await request(app.getHttpServer())
        .post('/schema-passthrough')
        .send({ name: 'Mimi', age: 3 })
        .expect(201)
        .expect({ name: 'Mimi', age: 3 });
    } finally {
      await app.close();
    }
  });
});
