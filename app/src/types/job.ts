import type { PlayerRegionFilter } from './player'

export interface Job {
  id: number;
  teamId: number | null;
  agentId?: number | null;
  agent?: { id: number; userId: number; name: string } | null;
  title: string;
  positions: number[];
  headcount: number;
  salaryMin?: number;
  salaryMax?: number;
  salaryUnit?: 'month' | 'match' | 'season';
  locationProvince?: string;
  locationCity?: string;
  requirements?: string;
  description?: string;
  matchId?: number;
  deadline?: string;
  status: 'draft' | 'published' | 'closed';
  auditStatus: 0 | 1 | 2;
  rejectReason?: string;
  createdAt: string;
  updatedAt: string;
  team?: {
    id: number;            // TeamProfile.id (used for /team-detail?id=)
    userId: number;        // User.id (used for chat peerId)
    teamName: string;
    teamShortName?: string;
  };
  match?: { id: number; competition?: string };
  _count?: { applications: number };
  unreadCount?: number;
  canSubscribeJobReview?: boolean;
}

export interface JobFilterParams {
  page?: number;
  pageSize?: number;
  keyword?: string;
  province?: string;
  city?: string;
  regions?: PlayerRegionFilter[];
  salaryUnit?: string;
  salaryMin?: number;
  positionIds?: number[];
  teamId?: number;
}

export type JobReminderFilters = Pick<JobFilterParams, 'keyword' | 'province' | 'city' | 'positionIds' | 'salaryUnit' | 'salaryMin'>

export interface CreateJobPayload {
  teamId?: number
  title: string;
  positions: number[];
  headcount: number;
  salaryMin?: number;
  salaryMax?: number;
  salaryUnit?: string;
  locationProvince?: string;
  locationCity?: string;
  requirements?: string;
  description?: string;
  matchId?: number;
  deadline?: string;
  status?: 'draft' | 'published';
}
