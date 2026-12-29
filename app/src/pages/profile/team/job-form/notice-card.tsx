import { mergePages } from './pages'
import Taro from '@tarojs/taro'
import { useEffect, useState, useRef } from 'react'
import { View, Text, Image, Textarea } from '@tarojs/components'
import { extractNotice, label } from '@/utils/notice-draft'
import { fields, type Values } from '@/utils/recruitment'
import { modelDraft, type Analysis } from '@/utils/notice-model'
import { analyzeNotice, isSimulator, readNotice, type Medium } from './notice-file'
import './notice-card.scss'

type Props = {
  locate: (key: string) => void
  onReading: (reading: boolean) => void
  form: Values
  dict: { id: number; name: string }[]
  apply: (patch: Values) => void
  complete: (patch: Values, review: boolean) => void
  reviewed: (count: number, pending: boolean) => void
  warn: () => void
}
export default function NoticeCard({ locate, onReading, form, dict, apply, warn, complete, reviewed }: Props) {
  const testing = process.env.TARO_APP_RECRUIT_READER === 'desktop' && isSimulator()
  const [ai, mode] = useState(testing)
  const [debug, debugging] = useState(false)
  const [pics, photos] = useState<{ tempFilePath: string; size: number }[]>([])
  const [step, phase] = useState(0)
  async function choose() {
    try {
      const r = await Taro.chooseMedia({
        count: 9 - pics.length,
        mediaType: ['image'],
        sizeType: ['original'],
      })
      if (r.tempFiles.some((f) => f.size > 10485760)) throw Error()
      photos([...pics, ...r.tempFiles].slice(0, 9))
      fail('')
    } catch (e) {
      if (!/cancel/i.test((e as any)?.errMsg || '')) fail('请选择每张不超过 10 MB 的图片')
    }
  }
  async function batch() {
    if (progress || !pics.length) return
    if (
      source.trim() &&
      !(
        await Taro.showModal({ title: '重新导入公告？', content: '成功读取后替换核对区原文，保留已填表单。' })
      ).confirm
    )
      return
    const ok = await Taro.showModal({
      title: '合并识别公告',
      content: testing
        ? '仅在本机提取文字，请使用已授权的脱敏材料。'
        : '仅上传已授权的脱敏图片进行文字识别。',
    })
    if (!ok.confirm) return
    const id = ++epoch.current,
      active = () => epoch.current === id
    phase(0)
    onReading(true)
    fail('')
    retry(undefined)
    try {
      const parts: string[] = []
      for (const pic of pics) {
        status('读取第 ' + (parts.length + 1) + ' / ' + pics.length + ' 张')
        parts.push(
          await readNotice(
            '图片',
            () => {},
            (fn) => {
              abort.current = fn
            },
            active,
            ai,
            false,
            pic,
          ),
        )
        if (!active()) return
      }
      const raw = mergePages(parts)
      text(raw)
      edit(true)
      total(undefined)
      offer(false)
      if (!ai) await run(raw)
    } catch (e) {
      if (active()) fail(e instanceof Error ? e.message : '读取失败，请重试')
    } finally {
      if (active()) {
        status('')
        onReading(false)
      }
    }
  }
  const [stats, report] = useState('')
  const [fallback, offer] = useState(false)
  const [fold, toggle] = useState(false)
  const [source, text] = useState('')
  const [editing, edit] = useState(false)
  const [progress, status] = useState('')
  const [error, fail] = useState('')
  const [sources, setSources] = useState<string[]>([])
  const [opened, setOpened] = useState(false)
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
    phase(1)
    if (!smart && !raw.trim().startsWith('{')) return extract(raw, started)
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
      if (!smart) return extract(raw, started)
      if (!isSimulator()) throw Error('当前仅支持 Mac 模拟器直连。可粘贴本机网页导出的结果。')
      try {
        extractNotice(raw, dict)
      } catch (e) {
        if (/多支球队|多组时间/.test((e as Error).message)) throw e
      }
      const ok = await Taro.showModal({
        title: '使用大模型识别？',
        content:
          '仅提交已授权、已脱敏公告。本机将遮盖常见联系方式，再将文字发送至 DeepSeek Flash，可能产生费用。请确认已检查原文。',
        confirmText: '确认调用',
      })
      if (id !== epoch.current || !ok.confirm) return
      phase(2)
      status('正在智能分析招募信息……')
      started = Date.now()
      const result = await analyzeNotice(raw, (fn) => {
        abort.current = fn
      })
      if (id === epoch.current) {
        phase(3)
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
      const values: Values = { ...('suggestions' in draft ? draft.suggestions : {}), ...draft.values }
      const evidence = draft.warnings.filter((w) => /依据：|原文补充：/.test(w))
      const warnings = Array.from(new Set(draft.warnings.filter((w) => !evidence.includes(w))))
      setSources(evidence)
      setOpened(false)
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
        ['local', 'localArea', 'localLevel', 'localNote'],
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
      complete(patch, !!(warnings.length || conflicts.length))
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
    phase(0)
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
              : stage + '失败，请重试或粘贴文字。',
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

  return (
    <View className="notice-ai">
      <View className="notice-ai__top" onClick={() => !progress && toggle(!fold)}>
        <View>
          <Text className="notice-ai__star">✦</Text> AI 智能发布
        </View>
        <Text className="notice-ai__fold">{fold ? '展开 ＋' : '收起 －'}</Text>
      </View>
      {!fold && (
        <>
          <View className="notice-ai__sub">上传已有招募公告，AI 自动为您填写招募信息。</View>
          {testing && (
            <Text className="notice-ai__small" onClick={() => debugging(!debug)}>
              开发调试
            </Text>
          )}
          {testing && debug && (
            <View className="notice-ai__tools">
              {[false, true].map((smart) => (
                <View
                  key={String(smart)}
                  className="notice-ai__mode"
                  style={{
                    background: smart === ai ? '#d9f791' : 'transparent',
                    color: smart === ai ? '#103b30' : '#235740',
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
            <View className="notice-ai__action" onClick={() => !progress && pics.length < 9 && choose()}>
              上传图片
            </View>
            <View className="notice-ai__action" onClick={() => file('PDF')}>
              上传文件
            </View>
            <View className="notice-ai__action" onClick={() => !progress && edit(true)}>
              粘贴文字
            </View>
          </View>
          {!!pics.length && !progress && (
            <View>
              {pics.map((p, i) => (
                <View className="notice-ai__tools" key={i}>
                  <Image
                    style={{ width: '56px', height: '52px' }}
                    mode="aspectFill"
                    src={p.tempFilePath}
                    onClick={() =>
                      Taro.previewImage({ current: p.tempFilePath, urls: pics.map((x) => x.tempFilePath) })
                    }
                  />
                  <Text>第 {i + 1} 张</Text>
                  {i > 0 && (
                    <Text
                      onClick={() => {
                        const a = pics.slice()
                        a.splice(i, 1)
                        a.splice(i - 1, 0, p)
                        photos(a)
                      }}
                    >
                      上移
                    </Text>
                  )}
                  <Text onClick={() => photos(pics.filter((_, j) => i !== j))}>删除</Text>
                </View>
              ))}
              <View className="notice-ai__tools">
                {pics.length < 9 && <Text onClick={choose}>＋ 继续添加</Text>}
                <View className="notice-ai__action" onClick={batch}>
                  识别图片（{pics.length}/9）
                </View>
              </View>
            </View>
          )}
          {testing && debug && (
            <View className="notice-ai__action" onClick={() => file('PDF', true)}>
              Mac 本机选文件（PDF / 图片）
            </View>
          )}
          {!!progress && (
            <View className="smart-progress">
              AI 正在为您整理招募信息
              {['正在读取招募公告', '正在提取招募条件', '正在识别赛事及球员要求', '正在生成招募信息'].map(
                (t, i) => (
                  <View key={t} className={i === step ? 'running' : i > step ? 'waiting' : ''}>
                    {i < step ? '✓ ' : i === step ? '◉ ' : '○ '}
                    {t}
                  </View>
                ),
              )}
              {progress.startsWith('读取第') ? progress : ''}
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
              {testing
                ? error
                : /不同球队|分开上传|取消|手动|未提取/.test(error)
                  ? error
                  : '识别失败，请重试或粘贴公告文字。'}
              　{last && <Text onClick={() => file(last)}>重试</Text>}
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
                placeholder="粘贴一份招募公告，核对后开始识别"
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
          {count !== undefined && !progress && (
            <View className="notice-ai__result">
              {testing && debug && <View>{stats}</View>}
              AI 智能识别完成，已为您填写 {count} 项招募信息。
              {pending.map((patch) => (
                <View className="notice-ai__compare" key={Object.keys(patch).join()}>
                  {Object.keys(patch).map((k) => (
                    <View key={k}>
                      {label(k)}：{display(k, form[k]) || '空'} → {display(k, patch[k])}
                    </View>
                  ))}
                  {sources.filter(line => Object.keys(patch).some(k => line.startsWith(label(k) + '依据：')))
                    .map((line, i) => <View key={i}>{line}</View>)}
                  <View className="notice-ai__tools">
                    <View
                      className="notice-ai__action"
                      onClick={() => {
                        queue(pending.filter((x) => x !== patch))
                        reviewed(count, pending.length > 1 || !!notes.length)
                      }}
                    >
                      {Object.keys(patch).some(k => form[k]?.length) ? '保留原值' : '跳过'}
                    </View>
                    <View
                      className="notice-ai__action"
                      onClick={() => {
                        apply(patch)
                        total(count + Object.keys(patch).length)
                        reviewed(count + Object.keys(patch).length, pending.length > 1 || !!notes.length)
                        queue(pending.filter((x) => x !== patch))
                      }}
                    >
                      采用识别值
                    </View>
                  </View>
                </View>
              ))}
              {notes.map((note) => {
                const field = fields.find((f) => note.startsWith(f.label) && f.when(form))
                return (
                  <View className="notice-ai__alert" key={note}
                    onClick={() => field && locate(field.key)}>
                    {note}{field ? ' · 去选择或修改 ›' : ''}
                  </View>
                )
              })}
              {!!notes.length && (
                <View className="notice-ai__action" onClick={() => {
                  review([])
                  reviewed(count, !!pending.length)
                }}>已核对以上提示 ✓</View>
              )}
              {!!sources.length && (
                <View onClick={() => setOpened(!opened)}>
                  {opened ? '收起' : '查看'}原文依据（{sources.length}）
                  {opened && sources.map((line, i) => <View key={i}>{line}</View>)}
                </View>
              )}
            </View>
          )}
        </>
      )}
    </View>
  )
}
