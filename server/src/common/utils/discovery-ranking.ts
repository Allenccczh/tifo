const HOUR = 3600000;

export function discoveryRankGroups(now = new Date()) {
  const chinaDate = new Date(now.getTime() + 8 * HOUR).toISOString().slice(0, 10);
  const today = new Date(`${chinaDate}T00:00:00+08:00`);
  const tomorrow = new Date(today.getTime() + 24 * HOUR);
  const recent = new Date(now.getTime() - 72 * HOUR);
  const yes = [
    { isVerified: true },
    { user: { lastActiveAt: { gte: today, lt: tomorrow } } },
    { profileScore: { gt: 70 } },
  ];
  const no = [
    { isVerified: false },
    { user: { OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: today } }, { lastActiveAt: { gte: tomorrow } }] } },
    { profileScore: { lte: 70 } },
  ];
  const exact = (count: number) => ({
    OR: Array.from({ length: 8 }, (_, mask) => mask)
      .filter(mask => mask.toString(2).replace(/0/g, '').length === count)
      .map(mask => ({ AND: yes.map((condition, index) => mask & (1 << index) ? condition : no[index]) })),
  });
  return [exact(3), exact(2), exact(1),
    { AND: [exact(0), { user: { lastActiveAt: { gte: recent } } }] },
    { AND: [exact(0), { user: { OR: [{ lastActiveAt: null }, { lastActiveAt: { lt: recent } }] } }] },
  ];
}

export type DiscoveryRankWhere = ReturnType<typeof discoveryRankGroups>[number];

/** Disjoint buckets are counted and sliced in the caller's repeatable-read transaction. */
export async function rankedProfilePage<T>(page: number, pageSize: number,
  count: (rank: DiscoveryRankWhere) => Promise<number>,
  find: (rank: DiscoveryRankWhere, skip: number, take: number) => Promise<T[]>,
  now = new Date(),
) {
  const groups = discoveryRankGroups(now);
  const counts = await Promise.all(groups.map(count));
  let skip = (page - 1) * pageSize;
  let remaining = pageSize;
  const queries: Array<Promise<T[]>> = [];
  for (let index = 0; index < groups.length && remaining > 0; index++) {
    if (skip >= counts[index]) { skip -= counts[index]; continue; }
    const take = Math.min(remaining, counts[index] - skip);
    queries.push(find(groups[index], skip, take));
    remaining -= take;
    skip = 0;
  }
  return { items: (await Promise.all(queries)).flat(), total: counts.reduce((sum, value) => sum + value, 0) };
}
