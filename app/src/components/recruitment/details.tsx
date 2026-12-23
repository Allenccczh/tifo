import { useEffect, useState } from 'react'
import { View, Text, Image } from '@tarojs/components'
import Taro from '@tarojs/taro'
import { getPositions } from '@/services/dict.service'
import { resolveFileUrl } from '@/utils/request'
import {
  kindLabel, state,
  labels,
  salary,
  positionText,
  countText,
  trialText,
  sections,
  type Values,
} from '@/utils/recruitment'
import './style.scss'

export default function Details({ job: j, preview = false }: { job: Values; preview?: boolean }) {
  const [dict, setDict] = useState<{ id: number; name: string }[]>([])
  useEffect(() => {
    getPositions()
      .then(setDict)
      .catch(() => {})
  }, [])
  const r = j.recruitment || {},
    team = j.team,
    publisher = j.agent || team
  const region = [j.locationProvince, j.locationCity, r.district].filter(Boolean).join(' · ')
  const date = [r.bornFrom, r.bornTo].filter(Boolean).join(' 至 ')
  const birth =
    r.bornFrom && r.bornTo
      ? date + '（含首尾）'
      : r.bornFrom
        ? date + ' 及以后出生'
        : r.bornTo
          ? date + ' 及以前出生'
          : r.birth
  const items = (i: number, keys: string[]) =>
    sections[i].fields.filter((f) => keys.includes(f.key)).map((f) => [f.label, r[f.key]])
  const groups: any[] = [
    [
      '基础招募信息',
      [
        ['招募方式', kindLabel(r.kind)],
        ['所属赛季', r.season],
        ['目标赛事', labels(r, 'events')],
        ['招募梯队', labels(r, 'squads')],
        ['场上位置', positionText(j, dict)],
        ['招募人数', countText(j)],
        ['所在地区', region],
        ['薪资待遇', salary(j)],
        ['招募有效期', j.deadline?.slice(0, 10) || (r.longTerm || (r.kind === '长期招募' && !j.deadline) ? '长期有效' : '')],
      ],
    ],
    [
      '球员招募条件',
      [
        ['出生日期', birth, r.birthLevel],
        ['属地要求', [...(r.local || []), ...(r.localArea || []), r.localNote], r.localLevel],
        ['足球履历', labels(r, 'career'), r.careerLevel],
        ['合同状态', [r.contract === '其他' ? '' : r.contract, r.contractNote]],
        ...items(1, ['height', 'weightMin', 'weightMax', 'foot']),
        ['球员能力要求', j.requirements],
      ],
    ],
    [
      '试训时间及地点',
      [
        ['试训时间', trialText(r)],
        [
          '试训地点',
          [
            ...(r.venue || []),
            r.visibility === '仅公开城市' ? '' : r.address,
            r.visibility === '通过审核后另行通知' ? r.visibility : '',
          ],
        ],
        ['试训说明', r.trialNote],
      ],
    ],
    [
      '费用与保障',
      [
        ['试训费用', [r.fee, r.amount && r.amount + ' 元', r.feeNote]],
        ['食宿安排', [r.stay, r.rate]],
        ...items(2, ['traffic', 'refund', 'refundNote', 'insurance', 'gear']),
      ],
    ],
    ['报名及报到材料', (r.materials || []).map((m: Values) => [m.stage, [m.name, m.level, m.note]])],
    [
      '报名方式',
      [
        ...items(4, ['methods']),
        ...(r.consent ? items(4, ['email', 'subject', 'contact', 'phone', 'wechat']) : []),
        ...items(4, ['mailNote', 'otherMethod', 'process', 'processNote']),
      ],
    ],
    ['招募补充说明', [['招募说明（背景）', j.description], ...items(5, ['benefits', 'notes'])]],
  ]
  return (
    <View className="recruit">
      <View className="rc-box">
        <Text className="rc-status">{state(j)}</Text>
        <View className="rc-title">{j.title}</View>
        {publisher && (
          <View
            className="rc-brand"
            onClick={() => {
              if (!preview)
                Taro.navigateTo({
                  url: j.agent
                    ? '/pages/home/agent-detail/detail?id=' + j.agent.id
                    : '/pages/home/team-detail/detail?id=' + team.id,
                })
            }}
          >
            {team?.logoUrl ? (
              <Image className="rc-logo" src={resolveFileUrl(team.logoUrl)} />
            ) : (
              <Text className="rc-logo">{(j.agent?.name || team?.teamName || '').slice(0, 1)}</Text>
            )}
            {j.agent?.name || team?.teamName}
            {team?.isVerified ? '　✓ 已认证' : ''}
            {!preview ? '　›' : ''}
          </View>
        )}
      </View>
      {groups.map(([name, rows]) => {
        const data = rows
          .map(([k, x, l]: any[]) => [k, Array.isArray(x) ? x.filter(Boolean).join(' · ') : x, l])
          .filter((a: any[]) => a[1])
        return data.length ? (
          <View key={name} className="rc-box">
            <View className="rc-heading">{name}</View>
            {data.map(([k, x, l]: string[], i: number) => (
              <View className="rc-row" key={k + i}>
                <Text className="rc-key">{k}</Text>
                <View className={['试训费用', '食宿安排', '报名截止'].includes(k) ? 'rc-important' : ''}>
                  {l && <Text className={l === '必须满足' ? 'rc-must' : 'rc-prefer'}>{l}</Text>}
                  {x}
                  {['报名邮箱', '邮件主题格式'].includes(k) && (
                    <Text className="rc-copy" onClick={() => Taro.setClipboardData({ data: x })}>
                      　复制
                    </Text>
                  )}
                </View>
              </View>
            ))}
          </View>
        ) : null
      })}
    </View>
  )
}
