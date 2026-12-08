import { Injectable, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';

@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  async onModuleInit() {
    await this.$connect();
    // Force utf8mb4 on every MySQL connection: mysql2's default handshake is
    // latin1, which corrupts Chinese writes and breaks LIKE '%中%' reads.
    // See docs/bugs/2026-04-23-v3-smoke-bugs.md Bug-1.
    await this.$executeRawUnsafe('SET NAMES utf8mb4');
  }

  async onModuleDestroy() {
    await this.$disconnect();
  }
}
