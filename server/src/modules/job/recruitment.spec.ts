import { checkRecruitment } from './recruitment'
import { jobFilterWhere, deadlineWhere } from './job-publication'
const base = {
  title: '公开测试',
  locationProvince: '江苏省',
  locationCity: '宿迁市',
  positions: [],
  headcount: 0,
}
const r = { kind: '定向招募', anyPosition: true, several: true, methods: ['平台内联系'] }
describe('recruitment guard', () => {
  it('allows simple forms and validates full state on partial edits', () => {
    expect(() => checkRecruitment({ ...base, recruitment: r })).not.toThrow()
    expect(() => checkRecruitment({ positions: [2] }, { ...base, recruitment: r })).toThrow()
    expect(() => checkRecruitment({ deadline: null }, { ...base, recruitment: r })).not.toThrow()
  })
  it.each([
    { fee: '收取试训费用' },
    { phone: '12345678' },
    { methods: ['邮箱报名'], email: 'local@example.test' },
    { visibility: '仅公开城市', venue: ['江苏', '宿迁', '宿城'] },
    { visibility: '通过审核后另行通知', address: '非公开' },
    { materials: [{ name: '原件' }] },
    { requirements: '重复映射' },
  ])('rejects unconfirmed or inconsistent extensions %j', (patch) => {
    expect(() => checkRecruitment({ ...base, recruitment: { ...r, ...patch } })).toThrow()
  })
  it('keeps China calendar deadlines inclusive', () => {
    expect(deadlineWhere(new Date('2027-01-01T16:00:00Z')).OR[1].deadline).toEqual({
      gte: new Date('2027-01-02'),
    })
  })
  it('combines filter clauses without dropping position matches', () => {
    expect(
      jobFilterWhere({
        event: '中冠',
        squad: 'U20',
        kind: '公开试训',
        free: '是',
        open: '是',
        positionIds: [3],
      }).AND,
    ).toHaveLength(6)
  })
})

it('allows explicit empty cities for broad coverage and rejects missing provinces or contradictory national coverage', () => {
  for (const locationProvince of ['全国','广东省','北京市','上海市','天津市','重庆市']) {
    expect(() => checkRecruitment({...base, locationProvince, locationCity:'', recruitment:r})).not.toThrow()
  }
  for (const locationProvince of ['', '全国']) {
    expect(() => checkRecruitment({...base, locationProvince, recruitment:r})).toThrow()
  }
})

it('preserves legacy minima only from stored records',()=>{
 const data={...base,recruitment:{...r,height:'188',weightMin:'75'}}
 checkRecruitment(data,{recruitment:{height:'175'}})
 expect(data.recruitment.height).toBe('175')
 expect(data.recruitment.weightMin).toBeUndefined()
})
