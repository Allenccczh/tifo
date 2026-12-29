import { useState, useRef } from 'react'
import CoveragePicker from '@/components/location-picker/coverage-picker'
import { View, Text, Picker, Input, Textarea } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { createJob, updateJob, getMyJobById } from '@/services/job.service'
import { getPositions } from '@/services/dict.service'
import { getMyAgent } from '@/services/agent.service'
import { getMyTeamIdentities } from '@/services/team-member.service'
import { useAuthStore } from '@/stores/auth'
import { useGuestGuard } from '@/utils/guestGuard'
import { getActiveTeamId, setActiveTeamId } from '@/utils/teamContext'
import { jobReviewSubmissionRoute } from '@/utils/profile-review-route'
import {
  sections,
  materials,
  levels,
  stages,
  toJob,
  fromJob,
  formIssues,
  fields,
  today,
  type Values,
  type Field,
} from '@/utils/recruitment'
import NoticeCard from './notice-card'
import { essential } from '@/utils/notice-draft'
import Details from '@/components/recruitment/details'
import type { TeamIdentity, Position, CreateJobPayload } from '@/types'
import './job-form.scss'

const hints: Record<string, string> = {
  title: '例如：2027赛季中冠联赛球员公开试训',
  eventsExtra: '例如：苏超',
  squadsExtra: '例如：U14',
  requirements: '例如：具备良好的职业素养、团队意识及高强度训练能力，无禁赛记录等。',
  subject: '姓名＋年龄＋场上位置＋宿迁楚王试训报名',
  rate: '例如：180元/天',
  phone: '填写后需勾选确认公开',
  email: '请填写球队报名邮箱',
}
const required = essential
const defaults: Values = { methods: ['平台内联系'], positions: [] }
const years = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() - 2 + i))
function chips(options: any[], chosen: any[], toggle: (s: any) => void, names?: string[]) {
  return (
    <View className="rf-chips">
      {options.map((x, i) => (
        <Text key={x} onClick={() => toggle(x)} className={'rf-chip' + (chosen.includes(x) ? ' picked' : '')}>
          {names?.[i] || x}
        </Text>
      ))}
    </View>
  )
}
function Materials({ rows, change }: { rows: Values[]; change: (v: Values[]) => void }) {
  const add = (name: string) =>
    change([...rows, { name: name === '其他' ? '' : name, level: levels[0], stage: stages[0], note: '' }])
  return (
    <View>
      <View className="rf-hint">仅说明材料要求，不收集证件。可为同一材料设置多个提交阶段。</View>
      {chips(
        materials,
        rows.map((x) => x.name),
        (x) => (rows.some((m) => m.name === x) ? change(rows.filter((m) => m.name !== x)) : add(x)),
      )}
      {rows.map((m, i) => {
        const set = (key: string, value: string) =>
          change(rows.map((item, n) => (n === i ? { ...item, [key]: value } : item)))
        return (
          <View key={i} className="rf-material">
            <View className="rf-line">
              <Text>{m.name || '自定义材料'}</Text>
              <Text className="rf-link" onClick={() => change(rows.filter((_, n) => i !== n))}>
                移除
              </Text>
            </View>
            {!materials.includes(m.name) && (
              <Input
                placeholder="材料名称"
                maxlength={80}
                value={m.name}
                onInput={(e) => set('name', e.detail.value)}
              />
            )}
            {chips(levels, [m.level], (x) => set('level', x))}
            {chips(stages, [m.stage], (x) => set('stage', x))}
            <Input
              placeholder="补充说明（选填）"
              maxlength={1000}
              value={m.note}
              onInput={(e) => set('note', e.detail.value)}
            />
            {!!m.name && (
              <Text className="rf-link" onClick={() => add(m.name)}>
                ＋ 另加提交阶段
              </Text>
            )}
          </View>
        )
      })}
    </View>
  )
}
export default function TeamJobFormPage() {
  const agentRole = useAuthStore((s) => s.activeRole === 'agent')
  const { checkGuest } = useGuestGuard()
  const [teams, setTeams] = useState<TeamIdentity[]>([])
  const [teamId, setTeam] = useState<number>()
  const [agent, setAgent] = useState('')
  const [dict, setDict] = useState<Position[]>([])
  const [v, set] = useState<Values>(defaults)
  const [id, setId] = useState<number>()
  const [open, expand] = useState<number[]>([0])
  const [preview, show] = useState(false)
  const [error, fail] = useState('加载中…')
  const [reading, setReading] = useState(false)
  const busy = useRef(false)
  const locked = useRef(false)
  const dirty = useRef(false)
  const team = teams.find((t) => t.teamId === teamId)?.team
  const warn = () => {
    if (!dirty.current) {
      dirty.current = true
      void Taro.enableAlertBeforeUnload?.({ message: '放弃尚未保存的招募修改？' })
    }
  }
  const toggle = (i: number) => expand((a) => (a.includes(i) ? a.filter((n) => n !== i) : [...a, i]))
  useLoad(async (o) => {
    if (await checkGuest()) return
    try {
      const [positions, identities, owner, job] = await Promise.all([
        getPositions(),
        agentRole ? null : getMyTeamIdentities(),
        agentRole ? getMyAgent() : null,
        o?.id ? getMyJobById(+o.id) : null,
      ])
      setDict(positions)
      const managed = identities?.items.filter((t) => t.canManage) || []
      if (agentRole && owner?.auditStatus !== 1) throw Error('经纪资料通过审核后即可发布招募')
      if (!agentRole && !managed.length) throw Error('暂无可管理球队')
      setTeams(managed)
      setAgent(owner?.name || '')
      setTeam(
        job?.teamId ?? managed.find((t) => t.teamId === getActiveTeamId())?.teamId ?? managed[0]?.teamId,
      )
      if (job) {
        setId(job.id)
        set({ ...defaults, ...fromJob(job) })
        Taro.setNavigationBarTitle({ title: '编辑招募' })
      }
      fail('')
    } catch (e) {
      fail((e as Error).message || '加载失败')
    }
  })
  const [checking, check] = useState(false)
  const [needsReview, reviewNotice] = useState(false)
  const [noticeCount, countNotice] = useState<number>()
  const [remote, remoteError] = useState<Record<string, string>>({})
  const errors = checking ? { ...formIssues(v), ...remote } : {}
  const problems = fields.filter((f) => f.when(v) && errors[f.key])
  function locate(key: string) {
    show(false)
    const section = sections.findIndex((s) => s.fields.some((f) => f.key === key))
    expand((prev) => (prev.includes(section) ? prev : [...prev, section]))
    const scroll = () => Taro.pageScrollTo({ selector: '#field-' + key, duration: 200 })
    if (Taro.nextTick) Taro.nextTick(scroll)
    else scroll()
  }
  function edit(k: string, x: any) {
    remoteError((prev) => {
      const next = { ...prev }
      delete next[k]
      return next
    })
    warn()
    if (k === 'kind')
      expand((a) => (x === '公开试训' ? (a.includes(2) ? a : [...a, 2]) : a.filter((n) => n !== 2)))
    set((prev) => {
      const next = { ...prev, [k]: k === 'methods' && x === undefined ? ['平台内联系'] : x }
      if (['contact', 'phone', 'email', 'wechat', 'methods'].includes(k)) delete next.consent
      if (k === 'visibility' && x !== '公开场地') {
        delete next.address
        next.venue = next.venue?.slice(0, 2)
      }
      if (k === 'pay' && x === '金额范围' && !next.unit) next.unit = '月'
      return next
    })
  }
  function input(f: Field) {
    const { key: k, type: t, options } = f,
      x = v[k],
      put = (a: any) => edit(k, a)
    if (t === 'materials') return <Materials rows={x || []} change={put} />
    if (t === 'one') return chips(options, [x], (a) => put(x === a && k !== 'kind' ? '' : a))
    if (t === 'many' || t === 'positions') {
      const pos = t === 'positions',
        arr: any[] = x || [],
        exclusive = (a: any) => typeof a === 'string' && (a.startsWith('不限') || a === '位置不限')
      return chips(
        pos ? ['位置不限', ...dict.map((p) => p.id)] : options,
        arr,
        (a) =>
          put(
            arr.includes(a)
              ? arr.filter((b) => b !== a)
              : exclusive(a)
                ? [a]
                : [...arr.filter((b) => !exclusive(b)), a],
          ),
        pos ? ['位置不限', ...dict.map((p) => p.name)] : undefined,
      )
    }
    if (k === 'area')
      return (
        <CoveragePicker
          cell
          label="所在地"
          value={{ locationProvince: x?.[0], locationCity: x?.[1] }}
          onConfirm={(province, city) => put(city ? [province, city] : [province])}
        />
      )
    if (t === 'region')
      return (
        <Picker
          mode="region"
          value={x || []}
          onChange={(e) =>
            put(
              e.detail.value.slice(
                0,
                k === 'localArea' || (k === 'venue' && v.visibility === '仅公开城市') ? 2 : 3,
              ),
            )
          }
        >
          <View className="rf-pick">{x?.join(' · ') || '选择地区'}　›</View>
        </Picker>
      )
    if (t === 'year')
      return (
        <Picker mode="selector" range={years} onChange={(e) => put(years[+e.detail.value])}>
          <View className="rf-pick">{x || '选择年份'}　›</View>
        </Picker>
      )
    if (t === 'deadline' || t === 'date')
      return (
        <View>
          <Picker
            mode="date"
            start={k === 'deadline' ? today() : '1900-01-01'}
            end="2099-12-31"
            value={x && x !== '长期有效' ? x : today()}
            onChange={(e) => put(e.detail.value)}
          >
            <View className="rf-pick">{x || '选择日期'}　›</View>
          </Picker>
          {t === 'deadline' && chips(['长期有效'], [x], (a) => put(x === a ? '' : a))}
        </View>
      )
    if (t === 'count')
      return (
        <View>
          <Input
            type="number"
            maxlength={3}
            placeholder="1–255 人"
            value={x === '若干人' ? '' : x || ''}
            onInput={(e) => put(e.detail.value)}
          />
          {chips(['若干人'], [x], (a) => put(x === a ? '' : a))}
        </View>
      )
    if (t === 'note')
      return (
        <Textarea
          autoHeight
          maxlength={1000}
          placeholder={hints[k] || '选填，最多1000字'}
          value={x || ''}
          onInput={(e) => put(e.detail.value)}
        />
      )
    return (
      <Input
        maxlength={k === 'title' ? 60 : 1000}
        type={t === 'number' ? 'number' : t === 'digit' ? 'digit' : 'text'}
        placeholder={hints[k] || '请输入'}
        value={x || ''}
        onInput={(e) => put(e.detail.value)}
      />
    )
  }
  async function submit(isPreview: boolean) {
    if (busy.current || locked.current) return
    if (reading) {
      Taro.showToast({ title: '请等待识别完成或取消识别', icon: 'none' })
      return
    }
    check(true)
    const issues = { ...formIssues(v), ...remote }
    const first = fields.find((f) => f.when(v) && issues[f.key])
    if (first) {
      locate(first.key)
      return
    }
    if (Object.keys(issues).length) {
      Taro.showToast({ title: Object.values(issues)[0], icon: 'none' })
      return
    }
    if (isPreview || !preview) {
      show(true)
      Taro.pageScrollTo({ scrollTop: 0, duration: 0 })
      return
    }
    busy.current = true
    try {
      if (!agentRole && !team) throw Error('请选择可管理的球队')
      if (teamId) setActiveTeamId(teamId)
      const payload = toJob(v) as CreateJobPayload
      const saved = id
        ? await updateJob(id, payload)
        : await createJob({ ...payload, status: 'published', teamId: agentRole ? undefined : teamId })
      locked.current = true
      dirty.current = false
      await Taro.disableAlertBeforeUnload?.()
      if (process.env.TARO_APP_LOCAL_MOCK === '1')
        Taro.redirectTo({ url: '/pages/home/job-detail/detail?id=' + saved.id })
      else if (id) Taro.navigateBack()
      else Taro.redirectTo({ url: jobReviewSubmissionRoute(saved.id) })
    } catch (e) {
      if ((e as { statusCode?: number }).statusCode === 400) {
        const msg = (e as Error).message || ''
        const field = /locationProvince|locationCity|地区/.test(msg)
          ? 'area'
          : fields.find(
              (f) => f.when(v) && (msg.includes(f.label) || new RegExp('\\b' + f.key + '\\b').test(msg)),
            )?.key
        if (field) {
          remoteError({ [field]: msg })
          locate(field)
          return
        }
        void Taro.showModal({
          title: '招募提交未通过',
          content:
            (e as Error).message === 'property recruitment should not exist'
              ? '当前服务端不支持新版招募字段 recruitment，请联系技术人员同步招募接口。表单已保留。'
              : (e as Error).message || '请核对招募信息',
          showCancel: false,
        })
      } else Taro.showToast({ title: (e as Error).message || '保存失败', icon: 'none' })
    } finally {
      busy.current = false
    }
  }
  if (error) return <View className="rf">{error}</View>
  return (
    <View className="rf">
      <View style={{ display: preview ? 'none' : 'block' }}>
        <NoticeCard
          locate={locate}
          reviewed={(count, pending) => {
            countNotice(count)
            reviewNotice(pending)
          }}
          complete={(patch, review) => {
            check(true)
            reviewNotice(review)
            remoteError({})
            countNotice(Object.keys(patch).length)
            const next = { ...v, ...patch }
            if (['contact', 'phone', 'email', 'wechat', 'methods', 'otherMethod'].some((k) => k in patch))
              delete next.consent
            if (!review && Object.keys(patch).length && !Object.keys(formIssues(next)).length) show(true)
            Taro.pageScrollTo({ scrollTop: 0, duration: 0 })
          }}
          onReading={setReading}
          form={v}
          dict={dict}
          warn={warn}
          apply={(patch) => {
            warn()
            set((prev) => {
              const next = { ...prev, ...patch }
              if (['contact', 'phone', 'email', 'wechat', 'methods', 'otherMethod'].some((k) => k in patch))
                delete next.consent
              if (patch.trial && patch.trial !== '指定日期范围') delete next.end
              if (patch.trial === '另行通知') delete next.start
              return next
            })
            expand((prev) =>
              Array.from(new Set([...prev, 0, ...(patch.kind === '公开试训' || patch.trial ? [2] : [])])),
            )
          }}
        />
      </View>
      {preview && noticeCount !== undefined && (
        <View className="smart-summary">
          AI 智能识别完成，已为您填写 {noticeCount} 项招募信息，请核对后发布。
        </View>
      )}
      {!preview && checking && (
        <View className="smart-summary">
          {problems.length ? (
            <View>
              还有 {problems.length} 项信息需要补充或修正
              {problems.map((f) => (
                <View key={f.key} className="smart-error" onClick={() => locate(f.key)}>
                  {f.label} ›
                </View>
              ))}
              <View onClick={() => locate(problems[0].key)}>立即补充</View>
            </View>
          ) : needsReview ? (
            '请核对橙色提示后预览'
          ) : (
            '信息已完善，可预览发布'
          )}
        </View>
      )}
      {preview ? (
        <Details preview job={{ ...toJob(v), team, agent: agent ? { name: agent } : null }} />
      ) : (
        <View>
          <View className="rf-brand">
            {agent || team?.teamName}　{process.env.TARO_APP_LOCAL_MOCK === '1' ? '本地模拟' : ''}
          </View>
          {!id &&
            teams.length > 1 &&
            chips(
              teams.map((t) => t.teamId),
              [teamId],
              (a) => {
                warn()
                setTeam(a)
              },
              teams.map((t) => t.team.teamName),
            )}
          {sections.map(({ name, fields }, i) => {
            const visible = fields.filter((f) => f.when(v))
            if (i === 0)
              visible.sort((a, b) => Number(required.includes(b.key)) - Number(required.includes(a.key)))
            const filled = visible.some((f) => v[f.key]?.length)
            return (
              <View id={i === 1 ? 'conditions' : 'module' + i} className="rf-box" key={name}>
                <View className="rf-line" onClick={() => toggle(i)}>
                  <Text className="rf-head">{name}</Text>
                  <Text className="rf-link">
                    {i ? (filled ? '已填写' : '选填') : '5 项必填'}　{open.includes(i) ? '收起' : '展开'}
                  </Text>
                </View>
                {open.includes(i) && (
                  <View>
                    {visible.map((f) => (
                      <View
                        id={'field-' + f.key}
                        key={f.key}
                        className={errors[f.key] ? 'rf-field smart-invalid' : 'rf-field'}
                      >
                        <View className="rf-line">
                          <Text>
                            {f.label}
                            {required.includes(f.key) ? ' *' : ''}
                          </Text>
                          {!required.includes(f.key) && !!v[f.key]?.length && (
                            <Text className="rf-link" onClick={() => edit(f.key, undefined)}>
                              清空
                            </Text>
                          )}
                        </View>
                        {input(f)}
                        {errors[f.key] && <View className="smart-error">{errors[f.key]}</View>}
                        {f.key === 'kind' && (
                          <View className="rf-hint">
                            球员招募：筛选球员档案后联系。公开试训：报名参加集中试训或选拔。
                          </View>
                        )}
                        {f.key === 'deadline' && (
                          <View className="rf-hint">选择报名截止日期，或勾选长期有效。</View>
                        )}
                      </View>
                    ))}
                    {i === 5 && (
                      <View
                        className="rf-hint"
                        onClick={() => {
                          if (!open.includes(1)) toggle(1)
                          Taro.pageScrollTo({ selector: '#conditions', duration: 200 })
                        }}
                      >
                        球员能力要求在「球员招募条件」中统一填写 ›
                      </View>
                    )}
                  </View>
                )}
              </View>
            )
          })}
        </View>
      )}
      <View className="rf-bar">
        <View
          className={preview ? '' : 'rf-primary'}
          onClick={() =>
            preview ? (show(false), Taro.pageScrollTo({ scrollTop: 0, duration: 0 })) : submit(true)
          }
        >
          {preview ? '返回编辑' : '预览招募'}
        </View>
        {preview && (
          <View className="rf-primary" onClick={() => submit(false)}>
            {id ? '保存修改' : '确认发布'}
          </View>
        )}
      </View>
    </View>
  )
}
