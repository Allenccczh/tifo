import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class StatusCardService {
  constructor(private prisma: PrismaService) {}

  async getTemplates() {
    return this.prisma.cardTemplate.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
    });
  }
}
