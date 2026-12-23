import Taro from '@tarojs/taro'
import { useEffect, useState, useRef } from 'react'
import { View, Text, Textarea } from '@tarojs/components'
import { extractNotice, label, missing } from '@/utils/notice-draft'
import type { Values } from '@/utils/recruitment'
import { readNotice, type Medium } from './notice-file'
import './notice-card.scss'

type Props = {
  onReading: (reading: boolean) => void
  form: Values
  dict: { id: number; name: string }[]
  apply: (patch: Values) => void
  warn: () => void
}
export default function NoticeCard({ onReading, form, dict, apply, warn }: Props) {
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
  function extract(raw: string) {
    total(undefined)
    review([])
    queue([])
    fail('')
    retry(undefined)
    try {
      const { values, warnings } = extractNotice(raw, dict)
      const patch: Values = {},
        conflicts: Values[] = []
      const current = latest.current
      const groups = [
        ['trial', 'start', 'end'],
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
          keys.some((k) => current[k]?.length) ||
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
      fail(e instanceof SyntaxError ? 'JSON 格式不正确，请核对原文' : (e as Error).message)
      edit(true)
    }
  }
  async function file(type: Medium) {
    if (progress) return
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
    retry(type)
    try {
      const raw = await readNotice(
        type,
        status,
        (fn) => {
          abort.current = fn
        },
        active,
      )
      if (active() && raw) {
        warn()
        text(raw)
        extract(raw)
      }
    } catch (e) {
      if (active())
        fail(
          /cancel/i.test((e as any)?.errMsg || '')
            ? '选择已取消'
            : e instanceof Error && !/fail|network|request/i.test(e.message)
              ? e.message
              : '识别连接失败，请确认已启动本机识别工具，或粘贴文字。',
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
      ? value.map((x) => (key === 'positions' ? dict.find((p) => p.id === x)?.name || x : x)).join('、')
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
          <View className="notice-ai__small">文字按规则提取 · 文件识别需 OCR · 仅生成草稿</View>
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
          {editing && !progress && (
            <View>
              <Textarea
                className="notice-ai__text"
                maxlength={20000}
                placeholder="粘贴单支球队的公告或导出的 JSON"
                value={source}
                onInput={(e) => {
                  warn()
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
                <View className="notice-ai__action" onClick={() => extract(source)}>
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
