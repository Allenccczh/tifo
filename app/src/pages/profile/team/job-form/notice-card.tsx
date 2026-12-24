import Taro from '@tarojs/taro'
import { useEffect, useState, useRef } from 'react'
import { View, Text, Textarea } from '@tarojs/components'
import { extractNotice, label, missing } from '@/utils/notice-draft'
import type { Values } from '@/utils/recruitment'
import { modelDraft, type Analysis } from '@/utils/notice-model'
import { analyzeNotice, isSimulator, readNotice, type Medium } from './notice-file'
import './notice-card.scss'

type Props = {
  onReading: (reading: boolean) => void
  form: Values
  dict: { id: number; name: string }[]
  apply: (patch: Values) => void
  warn: () => void
}
export default function NoticeCard({ onReading, form, dict, apply, warn }: Props) {
  const testing = process.env.TARO_APP_RECRUIT_READER === 'desktop'
  const [ai, mode] = useState(false)
  const [stats, report] = useState('')
  const [fallback, offer] = useState(false)
  const [fold, toggle] = useState(false)
  const [source, text] = useState('')
  const [editing, edit] = useState(false)
  const [progress, status] = useState('')
  const [error, fail] = useState('')
  const [notes, review] = useState<string[]>([])
  const [pending, queue] = useState<Values[]>([])
  const [count, total] = useState<number>()
  const [last, retry] = useState<Medium>()
  const epoch = useRef(0)
  const abort = useRef<() => void>()
  const latest = useRef(form)
  latest.current = form
  const cancel = () => {
    epoch.current++
    abort.current?.()
    abort.current = undefined
  }
  useEffect(() => () => cancel(), [])
  async function run(raw: string, started = Date.now(), smart = ai) {
    offer(false)
    report('')
    if (!smart) return extract(raw, started)
    const id = ++epoch.current
    fail('')
    total(undefined)
    onReading(true)
    status('等待确认…')
    try {
      if (!raw.trim() || raw.length > 20000) throw Error('请提供 1–20000 字公告')
      if (raw.trim().startsWith('{')) {
        const packet = JSON.parse(raw)
        if (packet.format === 'findteam-v1' && typeof packet.source === 'string') {
          if (
            !Array.isArray(packet.analysis?.items) ||
            typeof packet.analysis.model !== 'string' ||
            (packet.analysis.tokens != null && !Number.isSafeInteger(packet.analysis.tokens))
          )
            throw Error('导入结果无效')
          text(packet.source)
          return extract(packet.source, started, packet.analysis, true)
        }
      }
      if (!isSimulator()) throw Error('当前仅支持 Mac 模拟器直连。可粘贴本机网页导出的结果。')
      const ok = await Taro.showModal({
        title: '使用大模型识别？',
        content:
          '仅提交已授权、已脱敏公告。本机将遮盖常见联系方式，再将文字发送至 DeepSeek Flash，可能产生费用。请确认已检查原文。',
        confirmText: '确认调用',
      })
      if (id !== epoch.current || !ok.confirm) return
      status('正在智能分析招募信息……')
      started = Date.now()
      const result = await analyzeNotice(raw, (fn) => {
        abort.current = fn
      })
      if (id === epoch.current) {
        status('正在自动填写招募表单……')
        if (id === epoch.current) extract(raw, started, result)
      }
    } catch (e) {
      if (id === epoch.current) {
        fail(
          e instanceof Error && !/fail|request|JSON/i.test(e.message)
            ? e.message
            : '请检查本机智能识别服务，或使用本机网页。',
        )
        offer(true)
        edit(true)
      }
    } finally {
      if (id === epoch.current) {
        status('')
        onReading(false)
        abort.current = undefined
      }
    }
  }
  function extract(raw: string, started: number, result?: Analysis, imported = false) {
    total(undefined)
    review([])
    queue([])
    fail('')
    retry(undefined)
    try {
      const draft = result
        ? modelDraft(raw, dict, result)
        : { ...extractNotice(raw, dict), confirm: new Set<string>() }
      const { values, warnings } = draft
      const timing = ((Date.now() - started) / 1000).toFixed(1) + ' 秒'
      report(
        result
          ? (imported ? '外部导入 · 核对 ' : '识别 ') +
              timing +
              ' · ' +
              String(result.model).slice(0, 90) +
              ' · Token ' +
              (result.tokens ?? '未知') +
              ' · ' +
              (typeof result.cost === 'number'
                ? (result.currency === 'CNY' ? '预估上限 ¥' : '预估 $') + result.cost
                : '费用未知')
          : '普通识别 · ' + timing,
      )
      const patch: Values = {},
        conflicts: Values[] = []
      const current = latest.current
      const groups = [
        ['trial', 'start', 'end'],
        ['methods', 'phone', 'email', 'wechat', 'contact'],
        ['visibility', 'venue', 'address'],
        ['career', 'careerLevel', 'careerExtra'],
        ['birth', 'bornFrom', 'bornTo', 'birthLevel'],
        ['fee', 'amount', 'feeNote'],
        ['pay', 'salaryMin', 'salaryMax', 'unit'],
      ]
      for (const k of Object.keys(values)) if (!groups.some((g) => g.includes(k))) groups.push([k])
      for (const group of groups) {
        const keys = group.filter(
          (k) => values[k] != null && JSON.stringify(values[k]) !== JSON.stringify(current[k]),
        )
        if (!keys.length) continue
        const update: Values = {}
        for (const k of keys) update[k] = values[k]
        if (
          keys.some((k) => current[k]?.length || draft.confirm.has(k)) ||
          (result && group.some((k) => current[k]?.length)) ||
          (group.includes('trial') && (current.start || current.end)) ||
          (keys.includes('pay') && current.pay === '金额范围')
        )
          conflicts.push(update)
        else Object.assign(patch, update)
      }
      apply(patch)
      total(Object.keys(patch).length)
      review(warnings)
      queue(conflicts)
      edit(false)
    } catch (e) {
      offer(!!result)
      fail(e instanceof SyntaxError ? 'JSON 格式不正确，请核对原文' : (e as Error).message)
      edit(true)
    }
  }
  async function file(type: Medium, mac = false) {
    if (progress) return
    const started = Date.now()
    if (source.trim()) {
      const answer = await Taro.showModal({
        title: '重新导入公告？',
        content: '成功读取后将替换核对区原文。已填表单会保留，冲突项由你确认。',
      })
      if (!answer.confirm) return
    }
    const id = ++epoch.current
    const active = () => epoch.current === id
    onReading(true)
    fail('')
    retry(mac ? undefined : type)
    let stage = '选择文件'
    try {
      const raw = await readNotice(
        type,
        (step) => {
          stage = step
          status(step)
        },
        (fn) => {
          abort.current = fn
        },
        active,
        ai,
        mac,
      )
      if (active() && raw) {
        warn()
        total(undefined)
        offer(false)
        retry(undefined)
        text(raw)
        if (ai) edit(true)
        else await run(raw, started)
      }
    } catch (e) {
      if (active())
        fail(
          /cancel/i.test((e as any)?.errMsg || '')
            ? '选择已取消'
            : e instanceof Error && !/fail|network|request/i.test(e.message)
              ? e.message
              : stage + '失败，请用本机网页识别，再通过粘贴文字导入识别包。',
        )
    } finally {
      if (active()) {
        onReading(false)
        status('')
        abort.current = undefined
      }
    }
  }
  const display = (key: string, value: any) =>
    Array.isArray(value)
      ? value
          .map((x) =>
            key === 'positions'
              ? dict.find((p) => p.id === x)?.name || x
              : typeof x === 'object'
                ? x.name
                : x,
          )
          .join('、')
      : value
  const needed = missing(form)
  return (
    <View className="notice-ai">
      <View className="notice-ai__top" onClick={() => toggle(!fold)}>
        <View>
          <Text className="notice-ai__star">✦</Text> AI智能发布
        </View>
        <Text className="notice-ai__fold">{fold ? '展开 ＋' : '收起 －'}</Text>
      </View>
      {!fold && (
        <>
          <View className="notice-ai__sub">已有招募公告？上传后自动填写招募信息。</View>
          {testing && (
            <View className="notice-ai__tools">
              {[false, true].map((smart) => (
                <View
                  key={String(smart)}
                  className="notice-ai__mode"
                  style={{
                    background: smart === ai ? '#d9f791' : 'transparent',
                    color: smart === ai ? '#103b30' : 'white',
                  }}
                  onClick={() => {
                    if (progress || ai === smart) return
                    mode(smart)
                    fail('')
                    offer(false)
                    retry(undefined)
                    edit(!!source)
                  }}
                >
                  {smart ? 'AI智能识别' : '普通识别'}
                  <View>{smart ? 'OCR ＋ 大模型' : 'OCR ＋ 规则'}</View>
                </View>
              ))}
            </View>
          )}
          <View className="notice-ai__tools">
            <View className="notice-ai__action" onClick={() => file('图片')}>
              上传图片
            </View>
            <View className="notice-ai__action" onClick={() => file('PDF')}>
              上传PDF
            </View>
            <View className="notice-ai__action" onClick={() => !progress && edit(true)}>
              粘贴文字
            </View>
          </View>
          {process.env.TARO_APP_RECRUIT_READER === 'desktop' && isSimulator() && (
            <View className="notice-ai__tools">
              <View className="notice-ai__action" onClick={() => file('PDF', true)}>
                Mac 本机选文件（PDF / 图片）
              </View>
            </View>
          )}
          <View className="notice-ai__small">
            {ai
              ? 'Mac 本机服务 · 请先核对并脱敏，再确认调用'
              : '文字按规则提取 · 文件识别需 OCR · 仅生成草稿'}
          </View>
          {!!progress && (
            <View>
              {progress}　
              <Text
                onClick={() => {
                  cancel()
                  onReading(false)
                  status('')
                  fail('识别已取消')
                }}
              >
                取消
              </Text>
            </View>
          )}
          {!!error && (
            <View className="notice-ai__alert">
              {error}　{last && <Text onClick={() => file(last)}>重试</Text>}
            </View>
          )}
          {fallback && !progress && (
            <View
              className="notice-ai__action"
              onClick={() => {
                mode(false)
                run(source, Date.now(), false)
              }}
            >
              改用普通识别
            </View>
          )}
          {editing && !progress && (
            <View>
              <Textarea
                className="notice-ai__text"
                maxlength={20000}
                placeholder="粘贴单支球队的公告或导出的 JSON"
                value={source}
                onInput={(e) => {
                  warn()
                  offer(false)
                  text(e.detail.value)
                  total(undefined)
                  queue([])
                  review([])
                  fail('')
                }}
              />
              <View className="notice-ai__tools">
                <View className="notice-ai__action" onClick={() => edit(false)}>
                  取消
                </View>
                <View className="notice-ai__action" onClick={() => run(source)}>
                  识别并填入
                </View>
              </View>
            </View>
          )}
          {!editing && !!source && !progress && (
            <View className="notice-ai__small" onClick={() => edit(true)}>
              核对原文 / 重新识别　›
            </View>
          )}
          {count !== undefined && (
            <View className="notice-ai__result">
              {testing && <View>{stats}</View>}
              AI已为您填写{count}项信息，还有{needed.length}项需要补充。
              {!!needed.length && <View>缺少必填项：{needed.map(label).join('、')}</View>}
              {notes.map((note) => (
                <View key={note}>{note}</View>
              ))}
              {pending.map((patch) => (
                <View className="notice-ai__compare" key={Object.keys(patch).join()}>
                  {Object.keys(patch).map((k) => (
                    <View key={k}>
                      {label(k)}：{display(k, form[k]) || '空'} → {display(k, patch[k])}
                    </View>
                  ))}
                  <View className="notice-ai__tools">
                    <View
                      className="notice-ai__action"
                      onClick={() => queue(pending.filter((x) => x !== patch))}
                    >
                      保留原值
                    </View>
                    <View
                      className="notice-ai__action"
                      onClick={() => {
                        apply(patch)
                        total(count + Object.keys(patch).length)
                        queue(pending.filter((x) => x !== patch))
                      }}
                    >
                      采用识别值
                    </View>
                  </View>
                </View>
              ))}
            </View>
          )}
        </>
      )}
    </View>
  )
}
