import { useRef, useState } from 'react'
import { View, Text } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Form, Input, TextArea, Button, Empty } from '@nutui/nutui-react-taro'
import {
  submitCompetitionSuggestion,
  getMyCompetitionSuggestions,
} from '@/services/competition-suggestion.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import type { CompetitionSuggestion, SuggestionStatus } from '@/types'
import './competition-suggestion.scss'

const INTRO =
  '赛事太多，光靠我们补不全～ 把你常踢、想踢的赛事名称报给我们，核实后就会加进筛选项。筛选越细，大家越能一键找到对味的比赛——也欢迎重复提交，热度越高我们优先收录。'

const STATUS_META: Record<SuggestionStatus, { label: string; cls: string }> = {
  pending: { label: '审核中', cls: 'pending' },
  approved: { label: '已采纳', cls: 'approved' },
  rejected: { label: '未通过', cls: 'rejected' },
}

export default function CompetitionSuggestionPage() {
  const [items, setItems] = useState<CompetitionSuggestion[]>([])
  const [loaded, setLoaded] = useState(false)
  const { checkGuest } = useGuestGuard()
  const formRef = useRef<any>(null)

  const reload = async () => {
    const { items: next } = await getMyCompetitionSuggestions()
    setItems(next)
    setLoaded(true)
  }

  useLoad(async () => {
    if (await checkGuest()) return
    await reload()
  })

  const handleFinish = async (values: any) => {
    const name = (values.name || '').trim()
    if (name.length < 2) {
      Taro.showToast({ title: '请输入赛事名称（至少 2 个字）', icon: 'none' })
      return
    }
    try {
      await executeWithLoading('提交中...', () =>
        submitCompetitionSuggestion({
          name,
          region: (values.region || '').trim() || undefined,
          note: (values.note || '').trim() || undefined,
        }),
      )
      Taro.showToast({ title: '已提交，感谢补全！', icon: 'success' })
      formRef.current?.resetFields()
      await reload()
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '提交失败'), icon: 'none' })
    }
  }

  return (
    <View className="comp-suggest page-container">
      <View className="comp-suggest__intro">
        <Text className="comp-suggest__intro-title">赛事搜集 · 和大家一起补全</Text>
        <Text className="comp-suggest__intro-text">{INTRO}</Text>
      </View>

      <View className="comp-suggest__card">
        <Form
          ref={formRef}
          labelPosition="top"
          onFinish={handleFinish}
          footer={
            <Button type="primary" block onClick={() => formRef.current?.submit()}>
              提交赛事
            </Button>
          }
        >
          <Form.Item
            label="赛事名称"
            name="name"
            required
            rules={[{ required: true, message: '请输入赛事名称' }]}
          >
            <Input placeholder="如：上海市百队杯、周末业余联赛" maxLength={100} clearable />
          </Form.Item>
          <Form.Item label="地区（选填）" name="region">
            <Input placeholder="如：上海市浦东新区" maxLength={100} clearable />
          </Form.Item>
          <Form.Item label="备注（选填）" name="note">
            <TextArea placeholder="补充赛事主办方、举办时间等信息，便于我们核实" maxLength={500} autoSize style={{ minHeight: '100px', lineHeight: '20px' }} showCount />
          </Form.Item>
        </Form>
      </View>

      <View className="comp-suggest__history">
        <Text className="comp-suggest__history-title">我的提交记录</Text>
        {!loaded ? (
          <Text className="comp-suggest__loading">加载中…</Text>
        ) : items.length === 0 ? (
          <Empty title="还没有提交记录" description="报一个你常踢的赛事，提交后可在这里查看审核进度" />
        ) : (
          items.map((item) => {
            const meta = STATUS_META[item.status]
            return (
              <View key={item.id} className="comp-suggest__row">
                <View className="comp-suggest__row-main">
                  <Text className="comp-suggest__row-name">{item.name}</Text>
                  {item.region ? (
                    <Text className="comp-suggest__row-region">{item.region}</Text>
                  ) : null}
                  {item.status === 'approved' && item.competition ? (
                    <Text className="comp-suggest__row-result">已加入筛选项「{item.competition.name}」</Text>
                  ) : null}
                  {item.status === 'rejected' && item.reviewNote ? (
                    <Text className="comp-suggest__row-result">审核说明：{item.reviewNote}</Text>
                  ) : null}
                </View>
                <View className="comp-suggest__row-meta">
                  <Text className={`comp-suggest__status comp-suggest__status--${meta.cls}`}>
                    {meta.label}
                  </Text>
                  <Text className="comp-suggest__row-time">{item.createdAt.slice(0, 10)}</Text>
                </View>
              </View>
            )
          })
        )}
      </View>
    </View>
  )
}
