import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class DictService {
  constructor(private prisma: PrismaService) {}

  async getPositions() {
    return this.prisma.position.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getTacticalRoles() {
    const roles = await this.prisma.tacticalRole.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
    });
    // Group by group_name
    const grouped: Record<string, typeof roles> = {};
    for (const role of roles) {
      if (!grouped[role.groupName]) grouped[role.groupName] = [];
      grouped[role.groupName].push(role);
    }
    return grouped;
  }

  async getCompetitions() {
    return this.prisma.competition.findMany({
      where: { enabled: true },
      orderBy: { sortOrder: 'asc' },
    });
  }

  async getRoleCategories() {
    return this.prisma.roleCategory.findMany({
      orderBy: { sortOrder: 'asc' },
    });
  }
}
