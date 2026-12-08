import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('@/utils/request', () => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
}));

import { get } from '@/utils/request';
import * as matchService from './match.service';

describe('match.service', () => {
  beforeEach(() => vi.clearAllMocks());

  it('getMatchesByTeamName hits /matches/by-team-name with name query', async () => {
    await matchService.getMatchesByTeamName('Foo');
    expect(get).toHaveBeenCalledWith('/matches/by-team-name', { name: 'Foo' });
  });
});
