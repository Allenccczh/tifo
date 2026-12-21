import Taro from '@tarojs/taro'
import { matchJob, state, validate, type Values } from './recruitment'
const storeKey = 'findteam_latest_jobs_v1'
const names = ['黑龙江龙跃冰城足球俱乐部', '宿迁楚王足球俱乐部']
export const caseTeams = names.map((teamName, i) => ({
  id: 51 + i,
  userId: 251 + i,
  teamName,
  locationProvince: ['黑龙江省', '江苏省'][i],
  locationCity: ['哈尔滨市', '宿迁市'][i],
  competitions: [],
  registrationTypes: [],
}))
const material = (name: string, stage = '报名时提供') => ({ name, stage, level: '必须提供', note: '' })
const examples = [
  {
    kind: '球员选拔',
    season: '2027',
    events: ['中冠', '东北超'],
    birth: '指定出生日期范围',
    bornFrom: '1987-01-01',
    bornTo: '2011-12-31',
    localNote: '哈尔滨户籍、学籍或黑龙江其他属地关联',
    localLevel: '优先考虑',
    career: ['中冠经历', '职业联赛经历', '职业梯队经历', '足球学校经历'],
    careerLevel: '优先考虑',
    contractNote: '必须提供自由身证明',
    start: '2027-01-04',
    venue: ['哈尔滨市'],
    visibility: '仅公开城市',
    trialNote: '具体地点另行通知',
    fee: '免费试训',
    traffic: '球员自理',
    methods: ['邮箱报名'],
    materials: [
      material('个人足球简历'),
      material('身份证明'),
      ...['体检合格证明', '运动意外伤害保险证明', '身份证明'].map((x) => material(x, '现场报到时提供')),
    ],
    benefits: '入选后签署相应待遇合同',
  },
  {
    kind: '公开试训',
    season: '2027',
    events: ['中冠'],
    squads: ['一线队', '梯队'],
    birth: '指定日期及以后出生',
    bornFrom: '2005-01-01',
    birthLevel: '优先考虑',
    localNote: '宿迁本地户籍、生活、求学、工作经历',
    localLevel: '优先考虑',
    career: ['职业联赛或职业梯队经历', '正式比赛出场经历'],
    careerLevel: '优先考虑',
    contractNote: '自由身证明或原俱乐部同意试训函',
    start: '2027-01-04',
    end: '2027-01-20',
    venue: ['宿迁市'],
    address: '骆马湖足球训练基地',
    fee: '免费试训',
    stay: '球员自理',
    rate: '180元/天',
    traffic: '球员自理',
    insurance: '球员自行购买',
    gear: '球员自备',
    refundNote: '试训通过并正式签约后按俱乐部规定报销',
    methods: ['邮箱报名', '表单'],
    process: '提交材料审核后通知试训',
    benefits: '符合条件者可提供向苏超球队推荐的机会',
  },
]
export function localRecruitment(legacy: Values[], team: Values) {
  const cases: Values[] = examples.map((recruitment, i) => ({
    id: 51 + i,
    team: caseTeams[i],
    teamId: 51 + i,
    title: '2027赛季中冠' + (i ? '球员' : '') + recruitment.kind,
    locationProvince: caseTeams[i].locationProvince,
    locationCity: caseTeams[i].locationCity,
    positions: [],
    headcount: null,
    status: 'published',
    deadline: ['2026-12-31', '2027-01-01'][i],
    recruitment,
  }))
  const simple = {
    id: 53,
    title: '周末业余足球队招募队友',
    positions: [],
    headcount: 0,
    team,
    teamId: team.id,
    status: 'published',
    createdAt: new Date().toISOString(),
    locationProvince: '浙江省',
    locationCity: '杭州市',
    recruitment: { kind: '定向招募', anyPosition: true, several: true, methods: ['平台内联系'] },
  }
  const data: { mine: Values[]; favorites: number[] } = Taro.getStorageSync?.(storeKey) || {
    mine: [simple],
    favorites: [],
  }
  const save = () => Taro.setStorageSync?.(storeKey, data)
  return (method: string, path: string, p: Values) => {
    const rows = [
      ...data.mine.filter((j) => j.id !== 53),
      legacy[0],
      ...cases,
      ...data.mine.filter((j) => j.id === 53),
      ...legacy.slice(1),
    ]
    const list = (items: Values[]) => ({ items, total: items.length })
    if (path === '/team-members/mine')
      return list([{ teamId: team.id, team, canManage: true, role: 'owner' }])
    if (path === '/jobs/mine/list') return list(data.mine)
    if (path.startsWith('/favorites')) {
      const id = Number(p.targetId || path.split('/').pop())
      if (method === 'POST' && p.targetType === 'job' && !data.favorites.includes(id)) data.favorites.push(id)
      if (method === 'DELETE') data.favorites = data.favorites.filter((x) => x !== id)
      if (method !== 'GET') save()
      const items = rows
        .filter((x) => data.favorites.includes(x.id))
        .map((x) => ({
          id: x.id,
          targetType: 'job',
          targetId: x.id,
          createdAt: x.createdAt,
          target: { id: x.id, title: x.title, subtitle: x.team.teamName },
        }))
      return path === '/favorites/mine'
        ? list(items)
        : method === 'POST'
          ? items.find((x) => x.id === id)
          : { favorited: data.favorites.includes(id), ok: true }
    }
    if (path === '/jobs/search' || (path === '/jobs' && method === 'GET')) {
      const matches = rows
        .filter((j) => j.status === 'published' && matchJob(j, p))
        .sort((a, b) => Number(state(a) === '已截止') - Number(state(b) === '已截止'))
      const page = Number(p.page || 1),
        pageSize = Number(p.pageSize || 20)
      return {
        items: matches.slice((page - 1) * pageSize, page * pageSize),
        total: matches.length,
        page,
        pageSize,
      }
    }
    const id = Number(path.replace('/mine', '').split('/')[2])
    const mine = data.mine.find((x) => x.id === id)
    if (method === 'GET') {
      const j = path.includes('/mine/') ? mine : rows.find((x) => x.id === id)
      if (!j) throw Error('招募不存在')
      return j
    }
    if (path !== '/jobs' && !mine) throw Error('仅可管理本地模拟球队的招募')
    if (method === 'DELETE') data.mine = data.mine.filter((x) => x.id !== id)
    else if (path.endsWith('/close') && mine) mine.status = 'closed'
    else {
      const error = validate(p)
      if (error) throw Error(error)
      if (mine) Object.assign(mine, p)
      else
        data.mine.unshift({
          ...p,
          team,
          teamId: team.id,
          id: Math.max(100, ...rows.map((x) => x.id)) + 1,
          createdAt: new Date().toISOString(),
          status: 'published',
          auditStatus: 1,
        })
    }
    save()
    return mine || data.mine[0]
  }
}
