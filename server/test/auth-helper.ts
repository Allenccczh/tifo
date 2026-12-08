import { INestApplication } from '@nestjs/common';
import * as request from 'supertest';

export async function getTestToken(
  app: INestApplication,
  phone: string,
): Promise<string> {
  const response = await request(app.getHttpServer())
    .post('/api/v1/auth/login/phone')
    .send({ phone, password: '123456' })
    .expect(201);
  return response.body.data.token;
}
