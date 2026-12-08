import { request } from '@playwright/test'
import type { APIRequestContext, APIResponse } from '@playwright/test'
import { ACCOUNTS, type Role } from './helpers/accounts'
import { assertLocalSmokeTarget, smokeBaseURL } from './helpers/base-url'

const SEEDED_JOB_TITLE = '测试球队招募前场攻击手'

async function ensureOk(res: APIResponse, label: string) {
  if (!res.ok()) throw new Error(`${label} failed (HTTP ${res.status()}): ${await res.text()}`)
}

async function readData<T>(res: APIResponse, label: string): Promise<T> {
  await ensureOk(res, label)
  return (await res.json()).data as T
}

async function login(ctx: APIRequestContext, role: Role) {
  const { phone, password } = ACCOUNTS[role]
  const res = await ctx.post('/api/v1/auth/login/phone', { data: { phone, password } })
  const body = await res.json()
  if (!res.ok() || !body?.data?.token) throw new Error(`${role} fixture login failed (HTTP ${res.status()})`)
  return body.data as { token: string }
}

const auth = (token: string) => ({ Authorization: `Bearer ${token}` })

// Fail fast (with an actionable message) when the local harness isn't running,
// instead of letting every spec time out. Requires:
//   1. the H5 dev server on :10086  (cd app && pnpm run dev:h5)
//   2. the API server on :3000 with a seeded DB (it is proxied via /api/v1)
export default async function globalSetup() {
  assertLocalSmokeTarget()
  const ctx = await request.newContext({ baseURL: smokeBaseURL })
  try {
    try {
      await ctx.get('/')
    } catch (e: any) {
      throw new Error(
        `H5 dev server not reachable at ${smokeBaseURL}. Start it with: cd app && pnpm run dev:h5\nOriginal error: ${e?.message ?? e}`,
      )
    }

    const player = await login(ctx, 'player')
    const playerHeaders = auth(player.token)
    const jobs = await readData<{ items: Array<{ id: number; teamId: number; title: string }> }>(
      await ctx.get('/api/v1/jobs?page=1&pageSize=100'),
      'Jobs fixture lookup',
    )
    const job = jobs.items.find((item) => item.title === SEEDED_JOB_TITLE)
    if (!job) throw new Error(`Seeded job not found: ${SEEDED_JOB_TITLE}`)

    const favorites = await readData<{ items: Array<{ targetType: string; targetId: number }> }>(
      await ctx.get('/api/v1/favorites/mine', { headers: playerHeaders }),
      'Favorites fixture lookup',
    )
    if (!favorites.items.some((item) => item.targetType === 'job' && item.targetId === job.id)) {
      await ensureOk(await ctx.post('/api/v1/favorites', {
        headers: playerHeaders,
        data: { targetType: 'job', targetId: job.id },
      }), 'Favorite fixture')
    }

  } finally {
    await ctx.dispose()
  }
}
