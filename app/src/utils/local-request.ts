import { caseTeams, localRecruitment } from './local-recruitment'
import { createLocalChat } from './local-chat'
import guide from '../assets/images/home-hero-player.svg'
import banner from '../assets/referral-banner.jpg'

let activeRole: 'player' | 'team' = 'player'
const localIdentity = () => ({ roles: ['player', 'team'], activeRole, userType: activeRole === 'team' ? 2 : 1 })
const now = new Date().toISOString()
const base = { createdAt: now, updatedAt: now, auditStatus: 1, isVerified: true, profileScore: 95 }
const positions = ['中锋', '中场', '中后卫', '守门员'].map((name, i) => ({
  id: i + 1, name, abbreviation: ['CF', 'CM', 'CB', 'GK'][i], enabled: true, sortOrder: i,
}))
const teams = ['杭州青岚', '成都星野', '广州南风', '南京江岸'].map((teamName, i) => ({
  ...base, teamName, id: i + 1, userId: 201 + i, foundedYear: 2017 + i,
  locationProvince: ['浙江省', '四川省', '广东省', '江苏省'][i],
  locationCity: teamName.slice(0, 2) + '市', registrationTypes: [], competitions: [],
  competitionNames: ['城市足球联赛'], description: teamName + '足球俱乐部，每周三训练，周末参加城市联赛。',
}))
const localChat = createLocalChat(teams)
const players = ['林远', '周明泽', '陈宇航', '许一帆', '沈逸', '陆川', '方晨', '顾北'].map((realName, i) => {
  const position = positions[i % 4]
  const team = teams[i % 4]
  return {
    ...base, id: i + 1, userId: 101 + i, realName, nationality: '中国', gender: 1,
    birthDate: (1998 + i) + '-04-12', height: 177 + i, weight: 70 + i, preferredFoot: 'right',
    hukouProvince: team.locationProvince, hukouCity: team.locationCity, latestTeam: team.teamName,
    residenceCity: team.locationCity, residenceProvince: team.locationProvince, matchTypes: ['11人制'],
    positions: [{ id: i + 1, playerId: i + 1, positionId: position.id, position }],
    careers: [{ category: 'amateur', teamName: team.teamName, startDate: '2024-03', appearances: 28 }],
    user: { nickname: realName, lastActiveAt: now },
  }
})
const jobs = teams.map((team, i) => ({
  ...base, id: i + 1, team, teamId: team.id, title: team.teamName + '招募' + positions[i].name,
  positions: [i + 1], headcount: 2, salaryUnit: 'match', salaryMin: 300 + i * 100, salaryMax: 800,
  locationProvince: team.locationProvince, locationCity: team.locationCity, status: 'published',
  requirements: '有十一人制比赛经验，能稳定参加周末比赛。', description: team.description,
  deadline: new Date(Date.now() + 30 * 86400000).toISOString(),
}))
const recruit = localRecruitment(jobs, teams[0])
const invitees = ['小夏', '阿齐', '小周'].map((nickname, i) => ({
  number: i + 1, nickname, avatarUrl: null, unavailable: false, qualified: i < 1,
  teamCreated: true, jobPublished: i < 1, review: i < 1 ? 'approved' : 'pending',
}))
let claimed = false

export function localRequest(method: string, url: string, data?: Record<string, unknown>) {
  const [path, query] = url.split('?')
  const params: Record<string, unknown> = { ...data }
  if (query) for (const pair of query.split('&')) {
    const [key, value] = pair.split('=')
    params[decodeURIComponent(key)] = decodeURIComponent(value || '')
  }
  if (/^\/jobs(\/|$)/.test(path) || path === '/team-members/mine' || path === '/favorites/mine' || path.startsWith('/favorites/job/') || (path === '/favorites' && params.targetType === 'job')) return recruit(method,path,params)
  if (/^\/teams\/5[12]$/.test(path)) return caseTeams.find(t=>t.id===Number(path.split('/')[2]))
  if (path.startsWith('/chat/v2/')) return localChat(method, path, params)
  if (path === '/team-members/notifications/count') return { invitations: 0, joinRequests: 0 }
  if (method === 'PUT' && path === '/auth/active-role') {
    if (params.role !== 'team' && params.role !== 'player') throw Error('本地仅支持球员和球队')
    activeRole = params.role
    return { token: 'offline-only', ...localIdentity() }
  }
  if (path === '/auth/profile') return { id: 101, nickname: '林远', ...localIdentity() }
  if (path === '/teams/me' || path === '/teams/me/partial') {
    if (method === 'PUT') Object.assign(teams[0], params, { id: 1 })
    return { ...teams[0], userId: 101 }
  }
  if (path === '/auth/activity' || /^\/ad-banners\/[12]\/click$/.test(path)) return { ok: true }
  if (path === '/referrals/tasks' || path === '/referrals/rewards/claim') {
    const grantedCount = method === 'POST' && !claimed ? 1 : 0
    if (grantedCount) claimed = true
    return { page: 1, pages: 1, invitees, invitedCount: 3, qualifiedCount: 1, rewardLimit: 5,
      tasks: { playerScore: true }, claimedCount: Number(claimed), claimableCount: claimed ? 0 : 1, grantedCount,
      rewards: claimed ? [{ sequence: 1, claimedAt: now, rewardUrl: 'http://127.0.0.1:39999/mock', rewardNote: '模拟奖励' }] : [] }
  }
  if (path === '/ad-banners') return { total: 2, items: [{ id: 1, enabled: true, imageUrl: banner,
    linkType: 'page', linkValue: '/pages/common/referral/referral', sortOrder: 1, createdAt: now, clickCount: 0 },
    { id: 2, enabled: true, imageUrl: guide, linkType: 'page', linkValue: '/pages/common/introduction/introduction',
      sortOrder: 2, createdAt: now, clickCount: 0 }] }
  if (path.startsWith('/dict/')) return path === '/dict/positions' ? positions : []
  const discovery = path.startsWith('/discovery/teams-agents')
  const [, resource, id] = path.split('/')
  const rows = discovery || resource === 'teams' ? teams : resource === 'players' ? players : null
  if (rows && (method === 'GET' || path.endsWith('/search'))) {
    if (id === 'me') return resource === 'players' ? players[0] : null
    if (/^\d+$/.test(id)) return rows.find(row => row.id === Number(id))
    const ids = String(params.positionIds || '').split(',').map(Number)
    const matches = rows.filter(row => {
      if ('locationProvince' in row && Array.isArray(params.regions) && params.regions.length &&
        !params.regions.some(r => (!r.province || r.province === row.locationProvince) &&
          (!r.city || r.city === row.locationCity))) return false
      if (params.keyword && !JSON.stringify(row).includes(String(params.keyword))) return false
      if (params.positionIds && 'positions' in row && !row.positions.some(p => ids.includes(typeof p === 'number' ? p : p.positionId))) return false
      return true
    })
    const page = Number(params.page || 1)
    const pageSize = Number(params.pageSize || 20)
    const items = matches.slice((page - 1) * pageSize, page * pageSize)
    return { items: discovery ? items.map(profile => ({ type: 'team', profile })) : items, total: matches.length, page, pageSize, nextCursor: null }
  }
  if (method === 'GET') return { items: [], total: 0, count: 0, unreadCount: 0 }
  throw new Error('本地模拟环境不支持此操作')
}
