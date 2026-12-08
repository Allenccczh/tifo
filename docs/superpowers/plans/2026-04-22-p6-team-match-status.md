# P6: Team Match Status Labels Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Display team's related matches on the team profile page with 进行中 / 准备中 / 已完结 three-color status labels (PRD V3 §3.2, §4.4). UI-only — no schema change. Reuses existing `Match` entity.

**Architecture:** On team detail page, fetch all matches associated with the team (by `homeTeam` / `awayTeam` name match OR — if the Match table has an explicit `teamId` relation — by direct id). Group + label each match based on date: 进行中 (start ≤ now ≤ end), 准备中 (start > now), 已完结 (end < now). Render in a labeled section.

**Tech Stack:** Taro React + NutUI.

**Depends on:** None. Independent of P1-P5.

---

## Scope note

Match model in current schema (P1 baseline):
- `matchDate` (DateTime)
- `homeTeam`, `awayTeam` (string names — NOT ids)
- `status` (string, may reflect match phase already — confirm during implementation)

Since matches are referenced by team **name**, we need a server endpoint that joins by name. Add one: `GET /matches/by-team-name?name=<teamName>`. If the Match service already exposes filtering by team name via the existing keyword filter, we can reuse that. Verify during implementation; prefer reusing existing endpoint if possible.

No schema migration is required for P6.

---

## File Map

| Action | File | Responsibility |
|--------|------|----------------|
| Modify | `server/src/modules/match/match.service.ts` | Add `findByTeamName(name)` method (or verify existing filter works) |
| Modify | `server/src/modules/match/match.controller.ts` | Add `GET /matches/by-team-name` public endpoint |
| Modify | `app/src/services/match.service.ts` | Add `getMatchesByTeamName` function |
| Create | `app/src/components/team-match-status/team-match-status.tsx` | Renders 3-status section |
| Create | `app/src/components/team-match-status/team-match-status.scss` | Styles |
| Create | `app/src/utils/match-status.ts` | Derive 进行中/准备中/已完结 from match row |
| Create | `app/src/utils/match-status.spec.ts` | Status derivation tests |
| Modify | `app/src/pages/home/team-detail/detail.tsx` | Mount `<TeamMatchStatus />` |

---

## Phase 1 — Backend

### Task 1: Add `findByTeamName` endpoint

**Files:**
- Modify: `server/src/modules/match/match.service.ts`
- Modify: `server/src/modules/match/match.controller.ts`

First verify the existing keyword filter. Running:

```bash
grep -n "keyword\|homeTeam\|teamName" server/src/modules/match/match.service.ts
```

If the `findAll` keyword already includes `homeTeam.contains` / `awayTeam.contains` (plan inspection shows it does: lines 18-25 in match.service), a new endpoint is not strictly necessary — but an explicit `by-team-name` is cleaner for this UI.

Add to `match.service.ts`:

```typescript
async findByTeamName(name: string) {
  const items = await this.prisma.match.findMany({
    where: {
      OR: [
        { homeTeam: { contains: name } },
        { homeTeamShort: { contains: name } },
        { awayTeam: { contains: name } },
        { awayTeamShort: { contains: name } },
      ],
    },
    orderBy: { matchDate: 'desc' },
  });
  return { items, total: items.length };
}
```

Add to `match.controller.ts`:

```typescript
@Public()
@Get('by-team-name')
findByTeamName(@Query('name') name: string) {
  return this.matchService.findByTeamName(name ?? '');
}
```

Route order: place BEFORE `@Get(':id')` (same route-ordering rule as P1 Task 4).

Tests: add 1 service test (returns rows that match home or away team name), 1 controller test (delegation).

Commit:

```bash
git add server/src/modules/match
git commit -m "feat(server): add matches by-team-name endpoint for P6"
```

---

## Phase 2 — App

### Task 2: `match-status` utility

**Files:**
- Create: `app/src/utils/match-status.ts`
- Create: `app/src/utils/match-status.spec.ts`

- [ ] **Step 1: Tests**

```typescript
import { describe, it, expect } from 'vitest'
import { deriveMatchStatus, type MatchStatus } from './match-status'

describe('deriveMatchStatus', () => {
  const baseDate = new Date('2026-06-15T14:00:00Z')

  it('returns 已完结 when matchDate is before today', () => {
    const past = new Date('2026-06-10T14:00:00Z')
    expect(deriveMatchStatus(past.toISOString(), baseDate)).toBe<MatchStatus>('finished')
  })

  it('returns 准备中 when matchDate is after today', () => {
    const future = new Date('2026-06-20T14:00:00Z')
    expect(deriveMatchStatus(future.toISOString(), baseDate)).toBe<MatchStatus>('upcoming')
  })

  it('returns 进行中 on the same day', () => {
    const sameDay = new Date('2026-06-15T06:00:00Z')
    expect(deriveMatchStatus(sameDay.toISOString(), baseDate)).toBe<MatchStatus>('live')
  })

  it('handles null matchDate as 准备中', () => {
    expect(deriveMatchStatus(null, baseDate)).toBe<MatchStatus>('upcoming')
  })
})
```

- [ ] **Step 2: Implement**

```typescript
export type MatchStatus = 'live' | 'upcoming' | 'finished'

export const MATCH_STATUS_LABEL: Record<MatchStatus, string> = {
  live: '进行中',
  upcoming: '准备中',
  finished: '已完结',
}

export const MATCH_STATUS_COLOR: Record<MatchStatus, string> = {
  live: 'primary',
  upcoming: 'warning',
  finished: 'default',
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear()
    && a.getMonth() === b.getMonth()
    && a.getDate() === b.getDate()
}

export function deriveMatchStatus(matchDateIso: string | null | undefined, now: Date = new Date()): MatchStatus {
  if (!matchDateIso) return 'upcoming'
  const d = new Date(matchDateIso)
  if (sameDay(d, now)) return 'live'
  return d.getTime() < now.getTime() ? 'finished' : 'upcoming'
}
```

- [ ] **Step 3: Tests pass + commit**

```bash
pnpm test match-status
git add app/src/utils/match-status.ts app/src/utils/match-status.spec.ts
git commit -m "feat(app): add match-status utility (P6 PRD V3 §3.2)"
```

---

### Task 3: Match service helper

**File:** `app/src/services/match.service.ts`

Add (alongside existing `getMatches` / `getMatchById`):

```typescript
export function getMatchesByTeamName(name: string): Promise<{ items: Match[]; total: number }> {
  return get(`/matches/by-team-name`, { name })
}
```

Spec: 1 URL test (add to an existing `match.service.spec.ts` if present, else create one).

Commit:

```bash
git add app/src/services/match.service.ts app/src/services/match.service.spec.ts
git commit -m "feat(app): add getMatchesByTeamName"
```

---

### Task 4: `TeamMatchStatus` component

**Files:**
- Create: `app/src/components/team-match-status/team-match-status.tsx`
- Create: `app/src/components/team-match-status/team-match-status.scss`

```tsx
import { useEffect, useState, useMemo } from 'react'
import { View, Text } from '@tarojs/components'
import { Tag } from '@nutui/nutui-react-taro'
import { getMatchesByTeamName } from '@/services/match.service'
import { deriveMatchStatus, MATCH_STATUS_LABEL, MATCH_STATUS_COLOR, type MatchStatus } from '@/utils/match-status'
import type { Match } from '@/types'
import './team-match-status.scss'

interface Props {
  teamName: string
}

const GROUP_ORDER: MatchStatus[] = ['live', 'upcoming', 'finished']

export default function TeamMatchStatus({ teamName }: Props) {
  const [matches, setMatches] = useState<Match[]>([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!teamName) return
    let cancelled = false
    getMatchesByTeamName(teamName)
      .then(({ items }) => { if (!cancelled) setMatches(items) })
      .catch(() => { /* no-op */ })
      .finally(() => { if (!cancelled) setLoaded(true) })
    return () => { cancelled = true }
  }, [teamName])

  const grouped = useMemo(() => {
    const g: Record<MatchStatus, Match[]> = { live: [], upcoming: [], finished: [] }
    for (const m of matches) {
      const s = deriveMatchStatus(m.matchDate)
      g[s].push(m)
    }
    return g
  }, [matches])

  if (!loaded || matches.length === 0) return null

  return (
    <View className='tms'>
      <Text className='tms__title'>参赛信息</Text>
      {GROUP_ORDER.map((status) => (
        grouped[status].length > 0 && (
          <View key={status} className='tms__group'>
            <Tag type={MATCH_STATUS_COLOR[status] as any}>{MATCH_STATUS_LABEL[status]}</Tag>
            {grouped[status].map((m) => (
              <View key={m.id} className='tms__row'>
                <Text className='tms__competition'>{m.competition}</Text>
                <Text className='tms__teams'>{m.homeTeamShort} vs {m.awayTeamShort}</Text>
                <Text className='tms__date'>{m.matchDate?.slice(0, 10) ?? '-'}</Text>
              </View>
            ))}
          </View>
        )
      ))}
    </View>
  )
}
```

SCSS:

```scss
.tms {
  padding: 24px;
  background: var(--tifo-surface, #fff);
  border-radius: 16px;
  margin: 16px 0;

  &__title {
    display: block;
    font-size: 30px;
    font-weight: 600;
    color: var(--tifo-text-primary, #111);
    margin-bottom: 16px;
  }

  &__group {
    margin-bottom: 16px;
  }

  &__row {
    display: flex;
    justify-content: space-between;
    padding: 12px 0;
    border-bottom: 1px solid var(--tifo-border, #eee);
    font-size: 26px;

    &:last-child {
      border-bottom: none;
    }
  }

  &__competition {
    flex: 1;
    color: var(--tifo-text-primary, #111);
  }

  &__teams {
    flex: 1;
    text-align: center;
    color: var(--tifo-text-secondary, #666);
  }

  &__date {
    color: var(--tifo-text-tertiary, #999);
  }
}
```

Commit:

```bash
git add app/src/components/team-match-status
git commit -m "feat(app): add TeamMatchStatus component"
```

---

### Task 5: Mount on team detail page

**File:** `app/src/pages/home/team-detail/detail.tsx`

Read the file first. Import `TeamMatchStatus` and mount it in the detail page's body, passing the team's name:

```tsx
import TeamMatchStatus from '@/components/team-match-status/team-match-status'

// inside the return, after the team header / profile block:
{team?.teamName && <TeamMatchStatus teamName={team.teamName} />}
```

If the team detail page is coming from P3's team-detail changes, coordinate: P6 can be merged after P3 safely, or vice versa — the mount is additive.

Commit:

```bash
git add app/src/pages/home/team-detail/detail.tsx
git commit -m "feat(app): render TeamMatchStatus on team detail"
```

---

## Phase 3 — Validation

### Task 6: Build + test + PRD status

```bash
cd server && pnpm test && pnpm run build
cd app && pnpm test && pnpm run build:weapp
```

Update `docs/product/prd-v3.md` 实施进度 entry.

```bash
git add docs/product/prd-v3.md
git commit -m "docs(prd): mark P6 team match status labels as implemented"
```

---

## Deferred

- Match detail page from these rows (clicking a match row) — out of P6 scope; future iteration
- Admin ability to explicitly tag a match with teamId (vs name matching) — cleaner data model, future
- Empty-state UI (show "暂无比赛" instead of hiding section) — optional polish
- Removing orphaned `app/src/pages/match/` code / routes — consolidation task, can go in a P6 follow-up or after all P2-P6 ship
