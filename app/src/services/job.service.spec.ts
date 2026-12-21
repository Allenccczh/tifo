import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

import { get, post } from '@/utils/request';
import * as jobService from './job.service';

describe('job.service', () => {
  beforeEach(() => { vi.clearAllMocks() });

  it('getJobs passes params through', async () => {
    await jobService.getJobs({ page: 1, city: '北京' });
    expect(get).toHaveBeenCalledWith('/jobs', { page: 1, city: '北京' });
  });

  it('getJobById hits /jobs/:id', async () => {
    await jobService.getJobById(7);
    expect(get).toHaveBeenCalledWith('/jobs/7');
  });

  it('sends list regions and position arrays in the search body', async () => {
    const filters = { page: 2, positionIds: [3, 5], regions: [{ province: '浙江省' }] };
    await jobService.getJobs(filters);
    expect(post).toHaveBeenCalledWith('/jobs/search', filters);
    expect(get).not.toHaveBeenCalled();
  });

  it('createJob posts to /jobs', async () => {
    await jobService.createJob({ title: 't', positions: [1], headcount: 2 });
    expect(post).toHaveBeenCalledWith('/jobs', {
      title: 't',
      positions: [1],
      headcount: 2,
    });
  });

  it('closeJob posts to /jobs/:id/close', async () => {
    await jobService.closeJob(7);
    expect(post).toHaveBeenCalledWith('/jobs/7/close', {});
  });

  it('getMyJobs hits /jobs/mine/list', async () => {
    await jobService.getMyJobs();
    expect(get).toHaveBeenCalledWith('/jobs/mine/list', { teamId: undefined });
  });

  it('getMyJobs passes team context', async () => {
    await jobService.getMyJobs(3);
    expect(get).toHaveBeenCalledWith('/jobs/mine/list', { teamId: 3 });
  });
});
