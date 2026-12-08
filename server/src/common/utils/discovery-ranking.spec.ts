import { discoveryRankGroups, rankedProfilePage } from './discovery-ranking';

describe('discovery rank request boundaries', () => {
  it.each([
    ['2026-11-16T15:59:59.999Z', '2026-11-15T16:00:00.000Z'],
    ['2026-11-16T16:00:00.000Z', '2026-11-16T16:00:00.000Z'],
  ])('uses Beijing midnight for %s', (clock, expected) => {
    const group = discoveryRankGroups(new Date(clock))[0] as any;
    expect(group.OR[0].AND[1].user.lastActiveAt.gte.toISOString()).toBe(expected);
  });

  it('does not fetch any bucket when the requested page is past the total', async () => {
    const find = jest.fn();
    const result = await rankedProfilePage(3, 20, async () => 1, find);
    expect(result).toEqual({ items: [], total: 5 });
    expect(find).not.toHaveBeenCalled();
  });
});
