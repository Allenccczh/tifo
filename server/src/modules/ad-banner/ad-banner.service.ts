import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class AdBannerService {
  constructor(private prisma: PrismaService) {}

  async listActive() {
    const now = new Date();
    const items = await this.prisma.adBanner.findMany({
      where: {
        enabled: true,
        AND: [
          { OR: [{ startAt: null }, { startAt: { lte: now } }] },
          { OR: [{ endAt: null }, { endAt: { gte: now } }] },
        ],
      },
      orderBy: { sortOrder: 'asc' },
    });
    return { items, total: items.length };
  }

  async recordClick(id: number) {
    // updateMany is a no-op (count 0) for a missing id, avoiding a P2025 -> 500
    // on this public, fire-and-forget analytics endpoint.
    await this.prisma.adBanner.updateMany({
      where: { id },
      data: { clickCount: { increment: 1 } },
    });
    return { ok: true };
  }

  async list() {
    const items = await this.prisma.adBanner.findMany({ orderBy: { sortOrder: 'asc' } });
    return { items, total: items.length };
  }

  async findOne(id: number) {
    return this.prisma.adBanner.findUnique({ where: { id } });
  }

  async create(data: any) {
    return this.prisma.adBanner.create({
      data: {
        ...data,
        startAt: data.startAt ? new Date(data.startAt) : undefined,
        endAt: data.endAt ? new Date(data.endAt) : undefined,
      },
    });
  }

  async update(id: number, data: any) {
    return this.prisma.adBanner.update({
      where: { id },
      data: {
        ...data,
        startAt: data.startAt ? new Date(data.startAt) : undefined,
        endAt: data.endAt ? new Date(data.endAt) : undefined,
      },
    });
  }

  async delete(id: number) {
    await this.prisma.adBanner.delete({ where: { id } });
    return { ok: true };
  }
}
