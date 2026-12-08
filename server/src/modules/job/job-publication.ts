import type { Job, Prisma } from '@prisma/client';
import type { JobFilterDto } from './dto/job-filter.dto';

export type JobMatchFilters = Pick<JobFilterDto, 'keyword' | 'province' | 'city' | 'salaryUnit' | 'salaryMin' | 'positionIds'>;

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

export function publicAgentOrTeamJob(now = new Date()) {
  return { OR: [{ agentId: null }, acceptingAgentJob(now)] };
}

export function acceptingJob(now = new Date()): Prisma.JobWhereInput {
  return { ...publicJob, AND: [deadlineWhere(now), publicAgentOrTeamJob(now)] };
}

function jobFieldFilters(filter: JobMatchFilters) {
  const { province, city, salaryUnit, salaryMin, positionIds } = filter;
  return {
    ...(province && { locationProvince: province }),
    ...(city && { locationCity: city }),
    ...(salaryUnit && { salaryUnit }),
    ...(salaryMin != null && { salaryMin: { gte: salaryMin } }),
    ...(positionIds?.length && { AND: positionIds.map((pid) => ({ positions: { array_contains: pid } })) }),
  };
}

function keywordFields(keyword: string) {
  return [{ title: { contains: keyword } }, { description: { contains: keyword } }];
}

export function jobFilterWhere(filter: JobMatchFilters): Prisma.JobWhereInput {
  const { keyword } = filter;
  return {
    ...jobFieldFilters(filter),
    ...(keyword && { OR: [...keywordFields(keyword), { team: { teamName: { contains: keyword } } }, { agent: { name: { contains: keyword } } }] }),
  };
}

export function publicationFilterWhere(filter: JobMatchFilters): Prisma.JobPublicationWhereInput {
  const { keyword } = filter;
  return {
    ...jobFieldFilters(filter),
    title: { not: null },
    ...(keyword && { OR: [...keywordFields(keyword), { teamName: { contains: keyword } }] }),
  };
}

export async function recordJobPublication(
  tx: Prisma.TransactionClient,
  job: Job,
) {
  if (job.status !== publicJob.status || job.auditStatus !== publicJob.auditStatus || job.deletedAt) return;
  if (await tx.jobPublication.findUnique({ where: { jobId: job.id }, select: { jobId: true } })) return;
  let publisherName: string;
  if (job.agentId != null) {
    const visible = await tx.job.findUnique({ where: { id: job.id, ...acceptingAgentJob() }, select: { agent: { select: { name: true } } } });
    if (!visible?.agent) return;
    publisherName = visible.agent.name;
  } else {
    const team = await tx.teamProfile.findUniqueOrThrow({
      where: { id: job.teamId! }, select: { teamName: true },
    });
    publisherName = team.teamName;
  }
  const { id, title, description, positions, salaryMin, salaryUnit, locationProvince, locationCity } = job;
  await tx.jobPublication.createMany({
    data: [{
      jobId: id, publishedAt: new Date(), title, description, teamName: publisherName,
      positions: Array.isArray(positions) ? positions : [],
      salaryMin, salaryUnit, locationProvince, locationCity,
    }],
    skipDuplicates: true,
  });
}
