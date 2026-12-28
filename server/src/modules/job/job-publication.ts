import type { Prisma } from '@prisma/client';
import { PUBLIC_TEAM_WHERE } from '../../common/utils/profile-visibility';
import type { JobFilterDto } from './dto/job-filter.dto';

export const publicJob = { status: 'published', auditStatus: 1, deletedAt: null } as const;
export function deadlineWhere(now = new Date()) {
  // The job form stores a calendar date as UTC midnight. Keep it open through that day in China.
  const today = new Date(new Date(now.getTime() + 8 * 3600_000).toISOString().slice(0, 10));
  return {
    OR: [{ deadline: null }, { deadline: { gte: today } }],
  };
}

export function acceptingAgentJob(now = new Date()) {
  return { ...publicJob, agent: { auditStatus: 1 }, ...deadlineWhere(now) };
}

export function publicAgentOrTeamJob(includeAgent = true) {
  const teamJob = { agentId: null, team: PUBLIC_TEAM_WHERE };
  return includeAgent ? { OR: [teamJob, acceptingAgentJob()] } : teamJob;
}

export function jobFilterWhere({ keyword, salaryUnit, salaryMin, positionIds, kind, event, squad, open, free }: JobFilterDto): Prisma.JobWhereInput {
  const clauses:Prisma.JobWhereInput[]=[]
  const json=(key:string,value:string|boolean)=>({recruitment:{path:'$.'+key,equals:value}})
  if (kind) {
    const aliases = ['球员招募','定向招募'].includes(kind) ? ['球员招募','定向招募','长期招募']
      : kind === '公开试训' ? ['公开试训','球员选拔'] : [kind]
    clauses.push({ OR: aliases.map(value => json('kind', value)) })
  }
  if(free)clauses.push(json('fee',free==='是'?'免费试训':'收取试训费用'))
  if(open)clauses.push(open==='是'?deadlineWhere():{NOT:deadlineWhere()})
  for(const [key,value] of [['events',event],['squads',squad]] as const){
    if(value)clauses.push({OR:[{recruitment:{path:'$.'+key,array_contains:value}},json(key+'Extra',value)]})
  }
  if(positionIds?.length)clauses.push({OR:[json('anyPosition',true),{AND:positionIds.map(pid=>({positions:{array_contains:pid}}))}]})
  return {
    ...(salaryUnit && { salaryUnit }),
    ...(salaryMin != null && { salaryMin: { gte: salaryMin } }),
    ...(clauses.length && { AND: clauses }),
    ...(keyword && { OR: [
      { title: { contains: keyword } }, { description: { contains: keyword } },
      { team: { teamName: { contains: keyword } } }, { agent: { name: { contains: keyword } } },
    ] }),
  };
}
