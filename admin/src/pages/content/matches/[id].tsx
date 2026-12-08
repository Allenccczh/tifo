import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ProForm, ProFormCheckbox, ProFormText, ProFormDatePicker, ProFormDigit, ProFormSelect } from '@ant-design/pro-components'
import { Form, Spin, message } from 'antd'
import { getMatchDetail, createMatch, editMatch, getMatchTeams } from '@/services/match'
import { MATCH_STATUS_MAP } from '@/utils/constants'

const shortName = (value: string) => [...value.trim()].slice(0, 20).join('')

export default function MatchEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNew = id === 'new'
  const [loading, setLoading] = useState(!isNew)
  const [initialValues, setInitialValues] = useState<any>(null)
  const [form] = Form.useForm()
  const homeTeamId = Form.useWatch('homeTeamId', form)
  const awayTeamId = Form.useWatch('awayTeamId', form)
  const requestId = useRef('')

  useEffect(() => {
    if (!isNew && id) {
      getMatchDetail(Number(id))
        .then(setInitialValues)
        .catch(() => message.error('加载失败'))
        .finally(() => setLoading(false))
    }
  }, [id, isNew])

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />

  return (
    <ProForm
      form={form}
      title={isNew ? '新建赛事' : '编辑赛事'}
      initialValues={isNew ? { status: 'upcoming', notifyNewSchedule: false } : initialValues}
      onFinish={async (values) => {
        try {
          const { notifyNewSchedule, ...fields } = values
          const payload = {
            ...fields,
            homeTeamId: fields.homeTeamId ?? (isNew ? undefined : null),
            awayTeamId: fields.awayTeamId ?? (isNew ? undefined : null),
            homeTeamShort: shortName(fields.homeTeamShort || fields.homeTeam),
            awayTeamShort: shortName(fields.awayTeamShort || fields.awayTeam),
          }
          if (isNew) {
            if (notifyNewSchedule && !(fields.homeTeamId || fields.awayTeamId)) {
              message.error('请从平台球队中至少选择一支参赛球队')
              return
            }
            requestId.current ||= `${Date.now().toString(36)}-${Math.random().toString(36).slice(2).padEnd(12, '0')}`
            await createMatch({ ...payload, ...(notifyNewSchedule && { notifyNewSchedule, reminderRequestId: requestId.current }) })
            message.success('创建成功')
          } else {
            await editMatch(Number(id), payload)
            message.success('保存成功')
          }
          navigate('/content/matches')
        } catch (e: any) {
          message.error(e.message)
        }
      }}
      submitter={{
        searchConfig: { submitText: isNew ? '创建' : '保存', resetText: '取消' },
        onReset: () => navigate('/content/matches'),
      }}
    >
      <ProFormText name="competition" label="赛事名称" rules={[{ required: isNew, max: 100, whitespace: true }]} />
      <ProFormText name="competitionType" label="赛事类型" rules={[{ required: isNew, max: 20, whitespace: true }]} />
      {(['home', 'away'] as const).map((side) => {
        const sideName = side === 'home' ? '主队' : '客队'
        const teamKey = `${side}Team`
        const linkedId = side === 'home' ? homeTeamId : awayTeamId
        return (
          <div key={side}>
            <ProFormSelect
              name={`${teamKey}Id`}
              label={`关联平台${sideName}`}
              showSearch
              placeholder="搜索平台球队名称"
              request={async ({ keyWords }) => {
                const { items } = await getMatchTeams(keyWords)
                const options = items.map((team) => ({
                  value: team.id, label: `${team.teamName} · #${team.id}`,
                  teamName: team.teamName, shortName: team.teamShortName,
                }))
                const currentId = initialValues?.[`${teamKey}Id`]
                if (currentId && !keyWords && !options.some(({ value }) => currentId === value)) {
                  options.unshift({
                    value: currentId, label: `${initialValues[teamKey]} · #${currentId}`,
                    teamName: initialValues[teamKey], shortName: initialValues[`${teamKey}Short`],
                  })
                }
                return options
              }}
              fieldProps={{
                filterOption: false,
                onChange: (_value, option) => {
                  if (!option || Array.isArray(option)) return
                  form.setFieldValue(teamKey, option.teamName)
                  form.setFieldValue(`${teamKey}Short`, shortName(option.shortName || option.teamName))
                },
              }}
            />
            <ProFormText name={teamKey} label={sideName} fieldProps={{ readOnly: Boolean(linkedId) }}
              rules={[{ required: true, max: 100, whitespace: true }]} />
            <ProFormText name={`${teamKey}Short`} label={`${sideName}简称`} rules={[{ max: 20 }]} />
          </div>
        )
      })}
      <ProFormDigit name="homeScore" label="主队得分" min={0} />
      <ProFormDigit name="awayScore" label="客队得分" min={0} />
      <ProFormDatePicker name="matchDate" label="比赛日期" rules={[{ required: isNew }]} />
      <ProFormText name="matchTime" label="开赛时间（北京时间）" placeholder="例如 15:00"
        rules={isNew ? [{ required: true, pattern: /^(?:[01]\d|2[0-3]):[0-5]\d$/, message: '请输入 HH:mm 格式的时间' }] : [{ max: 10 }]} />
      <ProFormText name="city" label="城市" rules={[{ required: isNew, max: 50, whitespace: true }]} />
      <ProFormText name="venue" label="场地" rules={[{ required: isNew, max: 200, whitespace: true }]} />
      <ProFormSelect
        name="status"
        label="状态"
        rules={[{ required: true }]}
        options={Object.entries(MATCH_STATUS_MAP).map(([value, label]) => ({ value, label }))}
      />
      {isNew && (
        <ProFormCheckbox
          name="notifyNewSchedule"
          extra="只提醒已订阅参赛球队的用户。请关联至少一支平台球队，并填写未来的开赛时间。"
        >
          发送新活动提醒
        </ProFormCheckbox>
      )}
    </ProForm>
  )
}
