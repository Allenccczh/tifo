export interface Job {
  recruitment?: {anyPosition?:boolean;several?:boolean;kind?:string};
  id: number;
  teamId: number | null;
  agent?: { id: number; name: string } | null;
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
  status: 'draft' | 'published' | 'closed';
  auditStatus: 0 | 1 | 2;
  rejectReason?: string;
  createdAt: string;
  updatedAt: string;
  team?: { id: number; teamName: string; teamShortName?: string };
}
