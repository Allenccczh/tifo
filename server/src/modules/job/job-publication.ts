import type { Prisma } from '@prisma/client';
import { PUBLIC_TEAM_WHERE } from '../../common/utils/profile-visibility';
import type { JobFilterDto } from './dto/job-filter.dto';

export const publicJob = { status: 'published', auditStatus: 1, deletedAt: null } as const;
function deadlineWhere(now = new Date()) {
  // The job form stores a calendar date as UTC midnight. Keep it open through that day in China.
  const today = new Date(new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10));
  return {
    OR: [{ deadline: null }, { deadline: { gte: now } }, { deadline: today }],
  };
}

export function acceptingAgentJob(now = new Date()) {
  return { ...publicJob, agent: { auditStatus: 1 }, ...deadlineWhere(now) };
}

export function publicAgentOrTeamJob(includeAgent = true) {
  const teamJob = { agentId: null, team: PUBLIC_TEAM_WHERE };
  return includeAgent ? { OR: [teamJob, acceptingAgentJob()] } : teamJob;
}

export function jobFilterWhere({ keyword, salaryUnit, salaryMin, positionIds }: JobFilterDto): Prisma.JobWhereInput {
  return {
    ...(salaryUnit && { salaryUnit }),
    ...(salaryMin != null && { salaryMin: { gte: salaryMin } }),
    ...(positionIds?.length && { AND: positionIds.map((pid) => ({ positions: { array_contains: pid } })) }),
    ...(keyword && { OR: [
      { title: { contains: keyword } }, { description: { contains: keyword } },
      { team: { teamName: { contains: keyword } } }, { agent: { name: { contains: keyword } } },
    ] }),
  };
}
