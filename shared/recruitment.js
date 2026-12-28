// V1 fields are stable JSON keys. Labels can evolve independently.
const opt = (s) => s.split('|')
const field = (key, label, type = 'text', choices = '', when = () => true) => ({
  key,
  label,
  type,
  options: choices ? opt(choices) : [],
  when,
})
const one = (k, l, o, w) => field(k, l, 'one', o, w)
const many = (k, l, o, w) => field(k, l, 'many', o, w)
const note = (k, l, w) => field(k, l, 'note', '', w)
const at =
  (key, ...values) =>
  (v) =>
    values.includes(v[key])
const has = (key, value) => (v) => Array.isArray(v[key]) && v[key].includes(value)
const requireLevel = '必须满足|优先考虑'
const payer = '球队承担|球员自理|球队部分承担|另行说明'
const method = (value) => has('methods', value)
const other = (key, label) => field(key + 'Extra', label, 'text', '', has(key, '其他'))
const materials = opt(
  '个人足球简历|个人比赛出场数据|近期比赛视频|近期训练视频|个人荣誉及成绩|职业联赛履历证明|职业梯队履历证明|身份证明|户籍或学籍证明|自由身证明|原俱乐部同意试训函|体检合格证明|运动意外伤害保险证明|其他',
)
const levels = opt('必须提供|如有请提供|符合条件时提供')
const stages = opt('报名时提供|通过初审后提供|现场报到时提供')
const sections = [
  [
    '基础招募信息',
    [
      field('title', '招募标题'),
      one('kind', '招募方式', '球员招募|公开试训'),
      field('season', '所属赛季', 'year'),
      many('events', '目标赛事', '中超|中甲|中乙|中冠|足协杯|城市足球联赛|省级足球联赛|青少年足球联赛|其他'),
      other('events', '自定义赛事'),
      many('squads', '招募梯队', '一线队|预备队|U21|U20|U19|U18|U17|U16|U15|其他'),
      other('squads', '自定义梯队'),
      field('positions', '场上位置', 'positions'),
      field('headcount', '招募人数', 'count'),
      field('area', '所在地区', 'region'),
      one('pay', '薪资待遇', '金额范围|面议|暂不公开|无固定薪资'),
      ...['salaryMin', 'salaryMax'].map((k, i) =>
        field(k, i ? '薪资上限（元）' : '薪资下限（元）', 'number', '', at('pay', '金额范围')),
      ),
      one('unit', '计量单位', '月|场|季度', at('pay', '金额范围')),
      field('deadline', '招募有效期', 'deadline'),
    ],
  ],
  [
    '球员招募条件',
    [
      one('birth', '出生日期要求', '不限|指定出生日期范围|指定日期及以后出生|指定日期及以前出生'),
      field(
        'bornFrom',
        '最早出生日期（含）',
        'date',
        '',
        at('birth', '指定出生日期范围', '指定日期及以后出生'),
      ),
      field(
        'bornTo',
        '最晚出生日期（含）',
        'date',
        '',
        at('birth', '指定出生日期范围', '指定日期及以前出生'),
      ),
      one('birthLevel', '出生日期条件', requireLevel, (v) => v.birth && v.birth !== '不限'),
      many('local', '属地要求', '不限地域|本地户籍|本地学籍|本地工作经历|本地居住经历|本地青训经历|其他'),
      field('localArea', '对应省市', 'region', '', (v) => v.local?.length && !v.local.includes('不限地域')),
      one('localLevel', '属地条件', requireLevel, (v) => v.local?.length && !v.local.includes('不限地域')),
      note('localNote', '属地补充', (v) => v.local?.length && !v.local.includes('不限地域')),
      many(
        'career',
        '足球履历',
        '不限履历|中超经历|中甲经历|中乙经历|中冠经历|职业梯队经历|足球学校经历|高水平校园足球经历|城市联赛经历|正式比赛出场经历|海外足球经历|其他',
      ),
      one('careerLevel', '履历条件', requireLevel, (v) => v.career?.length && !v.career.includes('不限履历')),
      other('career', '其他履历'),
      one('contract', '合同状态', '不限|必须为自由身|自由身优先|非自由身需提供原俱乐部同意试训函|其他'),
      field('contractNote', '合同说明', 'text', '', at('contract', '其他')),
      field('weightMax', '最高体重（kg）', 'number'),
      one('foot', '惯用脚', '不限|左脚|右脚|双脚'),
      note('requirements', '球员能力要求'),
    ],
  ],
  [
    '试训安排',
    [
      one('trial', '试训时间', '指定单日|指定日期范围|另行通知'),
      field('start', '试训开始', 'date', '', at('trial', '指定单日', '指定日期范围')),
      field('end', '试训结束', 'date', '', at('trial', '指定日期范围')),
      one('visibility', '试训地点', '公开场地|仅公开城市|通过审核后另行通知'),
      field('venue', '试训地区', 'region', '', at('visibility', '公开场地', '仅公开城市')),
      field('address', '详细地址', 'text', '', at('visibility', '公开场地')),
      one('fee', '试训费用', '免费试训|收取试训费用|另行说明'),
      field('amount', '试训费（元）', 'digit', '', at('fee', '收取试训费用')),
      field('feeNote', '费用说明', 'text', '', at('fee', '收取试训费用', '另行说明')),
      one('stay', '食宿安排', payer),
      field('rate', '食宿标准'),
      one('traffic', '交通费用', payer),
      one('refund', '费用报销', '不予报销|试训通过后报销|正式签约后报销|按俱乐部规定执行'),
      field('refundNote', '报销条件'),
      one('insurance', '保险要求', '球队统一购买|球员自行购买|另行说明'),
      one('gear', '训练装备', '球队提供|球员自备|部分提供|另行说明'),
      note('trialNote', '试训补充说明'),
    ],
  ],
  ['报名及报到材料', [field('materials', '材料清单', 'materials')]],
  [
    '报名方式',
    [
      many('methods', '报名渠道', '平台内联系|邮箱报名|电话联系|微信联系|其他方式'),
      field('email', '报名邮箱', 'text', '', method('邮箱报名')),
      field('subject', '邮件主题格式', 'text', '', method('邮箱报名')),
      note('mailNote', '报名注意事项', method('邮箱报名')),
      field(
        'contact',
        '联系人',
        'text',
        '',
        (v) => method('电话联系')(v) || method('微信联系')(v) || method('邮箱报名')(v),
      ),
      field('phone', '联系电话', 'text', '', method('电话联系')),
      field('wechat', '微信号', 'text', '', method('微信联系')),
      field('otherMethod', '其他方式', 'text', '', method('其他方式')),
      one('consent', '联系方式公开确认', '确认公开以上联系方式', (v) =>
        v.methods?.some((m) => ['电话联系', '微信联系', '邮箱报名'].includes(m)),
      ),
      one('process', '报名流程', '联系球队后确认|提交材料审核后通知试训|可直接参加公开试训|其他'),
      field('processNote', '流程说明', 'text', '', at('process', '其他')),
    ],
  ],
  [
    '招募补充说明',
    [
      note('description', '招募背景'),
      note('benefits', '入选后待遇及发展机会'),
      note('notes', '其他注意事项'),
    ],
  ],
].map(([name, fields]) => ({ name, fields }))
const fields = sections.flatMap((s) => s.fields)
const standard = opt(
  'title|headcount|positions|area|salaryMin|salaryMax|deadline|description|requirements|unit',
)
const today = (time = Date.now()) => new Date(time + 28800000).toISOString().slice(0, 10)
function state(job, time = Date.now()) {
  const date = job.deadline?.slice(0, 10)
  if (job.status === 'closed' || (date && date < today(time))) return '已截止'
  if (date && date <= today(time + 3 * 86400000)) return '即将截止'
  return !date && (job.recruitment?.longTerm || job.recruitment?.kind === '长期招募') ? '长期有效' : '招募中'
}
function inspect(j, issues) {
  const note = (key, message) => {
    if (!issues) return
    if (!issues[key]) issues[key] = message
  }
  const r = j.recruitment
  if (!r) return ''
  if (typeof r !== 'object' || Array.isArray(r)) return '招募信息格式错误'
  for (const key of ['description', 'requirements'])
    if (j[key] != null && (typeof j[key] !== 'string' || j[key].length > 1000))
      note(key, '招募说明和能力要求最多1000字')
  if (!j.title?.trim() || j.title.length > 60) note('title', '请填写 1–60 字招募标题')
  if (!r.kind) note('kind', '请选择招募方式')
  if (
    !j.locationProvince?.trim() ||
    j.locationProvince.length > 50 ||
    typeof j.locationCity !== 'string' ||
    (j.locationCity !== '' && !j.locationCity.trim()) ||
    j.locationCity.length > 50 ||
    (j.locationProvince === '全国' && j.locationCity)
  )
    note('area', '请选择所在地区')
  if (
    !Array.isArray(j.positions) ||
    !j.positions.every((x) => Number.isInteger(x) && x > 0) ||
    (r.anyPosition === true ? j.positions.length !== 0 : !j.positions.length)
  )
    note('positions', '请选择场上位置或位置不限')
  if (
    r.several === true
      ? j.headcount !== 0
      : !Number.isInteger(j.headcount) || j.headcount < 1 || j.headcount > 255
  )
    note('headcount', '人数应为 1–255 或若干人')
  if (!Array.isArray(r.methods) || !r.methods.length) note('methods', '请选择报名方式')
  for (const key of ['eventsExtra', 'squadsExtra'])
    if (r[key]?.length > 100) note(key, '自定义赛事或梯队最多100字')
  const validDate = (s) =>
    typeof s === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  if (j.deadline && (!validDate(j.deadline.slice(0, 10)) || r.longTerm)) note('deadline', '请检查截止日期')
  if (r.pay === '金额范围') {
    if (j.salaryMin == null && j.salaryMax == null) note('salaryMin', '请至少填写一个薪资金额')
    for (const key of ['salaryMin', 'salaryMax'])
      if (j[key] != null && (!Number.isInteger(j[key]) || j[key] <= 0 || j[key] > 2147483647))
        note(key, '请填写有效的正整数金额')
    if (!['month', 'season', 'match'].includes(j.salaryUnit)) note('unit', '请选择薪资单位')
    if (j.salaryMax != null && j.salaryMin > j.salaryMax) note('salaryMax', '上限不能低于下限')
  } else if (j.salaryMin != null || j.salaryMax != null || j.salaryUnit) note('pay', '薪资选项冲突')
  for (const [k, v] of Object.entries(r)) {
    if (['anyPosition', 'several', 'longTerm'].includes(k)) {
      if (typeof v !== 'boolean') note(k, '选项格式错误')
      continue
    }
    if (k === 'district') {
      if (typeof v !== 'string' || v.length > 60) note('area', '区域无效')
      continue
    }
    if (k === 'height' || k === 'weightMin') continue // legacy data only
    const f = fields.find((x) => x.key === k)
    if (!f || standard.includes(k) || !f.when(r)) {
      note(k, '请检查招募字段 ' + k)
      continue
    }
    if (k === 'kind' && ['定向招募', '球员选拔', '长期招募'].includes(v)) continue
    if (f.type === 'many') {
      if (
        !Array.isArray(v) ||
        !v.length ||
        new Set(v).size !== v.length ||
        v.some((x) => !f.options.includes(x)) ||
        (v.length > 1 && v.some((x) => x.startsWith('不限')))
      )
        note(k, f.label + '选项错误')
    } else if (k === 'materials') {
      if (
        !Array.isArray(v) ||
        v.length > 50 ||
        v.some(
          (m) =>
            !m ||
            typeof m.name !== 'string' ||
            !m.name.trim() ||
            m.name.length > 80 ||
            !levels.includes(m.level) ||
            !stages.includes(m.stage) ||
            typeof m.note !== 'string' ||
            m.note.length > 1000 ||
            Object.keys(m).some((x) => !['name', 'level', 'stage', 'note'].includes(x)),
        )
      )
        note(k, '请检查材料名称和提交要求')
    } else if (f.type === 'region') {
      if (
        !Array.isArray(v) ||
        v.length < 2 ||
        v.length > (k === 'venue' && r.visibility === '仅公开城市' ? 2 : 3) ||
        v.some((x) => typeof x !== 'string' || !x.trim() || x.length > 60)
      )
        note(k, '请检查地区')
    } else if (
      typeof v !== 'string' ||
      !v.trim() ||
      v.length > 1000 ||
      (f.type === 'one' && !f.options.includes(v)) ||
      (f.type === 'date' && !validDate(v)) ||
      (f.type === 'year' && !/^20\d{2}$/.test(v)) ||
      (f.type === 'number' && (!/^\d+$/.test(v) || +v < 1 || +v > 300))
    )
      note(k, f.label + '填写有误')
  }
  for (const f of fields)
    if (
      [
        'bornFrom',
        'bornTo',
        'start',
        'end',
        'eventsExtra',
        'squadsExtra',
        'contractNote',
        'otherMethod',
        'processNote',
        'consent',
        'venue',
        'email',
        'phone',
        'wechat',
        'feeNote',
      ].includes(f.key) &&
      f.when(r) &&
      !r[f.key]
    )
      note(f.key, '请填写或确认' + f.label)
  for (const key of ['bornFrom', 'bornTo']) if (r[key] > today()) note(key, '出生日期不得晚于今天')
  if (r.bornFrom > r.bornTo) note('bornTo', '出生日期范围有误')
  if (r.start > r.end) note('end', '试训结束日期不能早于开始日期')
  if (r.fee === '收取试训费用' && (!/^\d{1,7}(\.\d{1,2})?$/.test(r.amount) || !(+r.amount > 0)))
    note('amount', '请填写有效试训费用')
  if (r.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email)) note('email', '请检查报名邮箱')
  if (r.phone && (!/^[+\d ()-]{6,24}$/.test(r.phone) || r.phone.replace(/\D/g, '').length < 6))
    note('phone', '请检查报名电话')
  return ''
}
function validate(j, issues = {}) {
  const error = inspect(j, issues)
  return error || Object.values(issues)[0] || ''
}
module.exports = { sections, fields, standard, materials, levels, stages, state, today, validate }
