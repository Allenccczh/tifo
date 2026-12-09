import { useState, useCallback, useRef } from 'react'
import { View, Text, Picker } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Input, Radio, Form, Button, TextArea, Popup } from '@nutui/nutui-react-taro'
import MultiPicker from '@/components/multi-picker/multi-picker'
import LocationPicker from '@/components/location-picker/location-picker'
import PlayerRegionFilter from '@/components/player-region-filter/player-region-filter'
import { createJob, updateJob, getMyJobById } from '@/services/job.service'
import { getMyAgent } from '@/services/agent.service'
import { useAuthStore } from '@/stores/auth'
import { getPositions } from '@/services/dict.service'
import { getMyTeamIdentities } from '@/services/team-member.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import { jobReviewSubmissionRoute } from '@/utils/profile-review-route'
import { formatJobRegion, NATIONWIDE_JOB_REGION } from '@/utils/job-region'
import { getActiveTeamId, setActiveTeamId } from '@/utils/teamContext'
import type { CreateJobPayload, Position, TeamIdentity } from '@/types'
import type { PlayerRegionFilter as Region } from '@/types/player'
import './job-form.scss'

type ExtForm = {
  locationProvince?: string
  locationCity?: string
  positions: (number | string)[]
  deadline?: string
}

export default function TeamJobFormPage() {
  const agentRole = useAuthStore(s => s.activeRole === 'agent')
  const [agentName, setAgentName] = useState('')
  const [loadError, setLoadError] = useState('')
  const [extForm, setExtForm] = useState<ExtForm>({ positions: [] })
  const [regionDraft, setRegionDraft] = useState<Region[] | null>(null)
  const [positionOptions, setPositionOptions] = useState<Position[]>([])
  const [identities, setIdentities] = useState<TeamIdentity[]>([])
  const [selectedTeamId, setSelectedTeamId] = useState<number | undefined>(getActiveTeamId())
  const [jobId, setJobId] = useState<number | undefined>(undefined)
  const [ready, setReady] = useState(false)
  const [savedDeadline, setSavedDeadline] = useState<string>()
  const [initialValues, setInitialValues] = useState<Record<string, any>>({})
  const { checkGuest } = useGuestGuard()
  const formRef = useRef<any>(null)
  const isEdit = jobId != null
  const deadline = extForm.deadline ?? savedDeadline

  async function load(options?: { id?: string }) {
    if (await checkGuest()) return
    const [positions, identityResult, agent] = await Promise.all([
      getPositions(), agentRole ? null : getMyTeamIdentities(), agentRole ? getMyAgent() : null,
    ])
    setPositionOptions(positions)
    const manageable = identityResult?.items.filter((item) => item.canManage) ?? []
    setIdentities(manageable)
    if (agent) {
      if (agent.auditStatus !== 1) throw new Error('经纪资料通过审核后即可提交职位')
      setAgentName(agent.name)
    }

    const editId = options?.id ? Number(options.id) : undefined
    if (editId) {
      Taro.setNavigationBarTitle({ title: '编辑职位' })
      const job = await getMyJobById(editId)
      setJobId(editId)
      if (job.teamId != null) {
        setSelectedTeamId(job.teamId)
        setActiveTeamId(job.teamId)
      }
      setSavedDeadline(job.deadline?.slice(0, 10))
      setExtForm({
        locationProvince: job.locationProvince,
        locationCity: job.locationCity,
        positions: job.positions ?? [],
      })
      setInitialValues({
        title: job.title,
        headcount: String(job.headcount ?? ''),
        salaryMin: job.salaryMin != null ? String(job.salaryMin) : '',
        salaryMax: job.salaryMax != null ? String(job.salaryMax) : '',
        salaryUnit: job.salaryUnit ?? '',
        description: job.description ?? '',
        requirements: job.requirements ?? '',
      })
    } else {
      const active = manageable.find((item) => item.teamId === getActiveTeamId()) ?? manageable[0]
      if (active) {
        setSelectedTeamId(active.teamId)
        setActiveTeamId(active.teamId)
      }
    }
    setReady(true)
  }
  useLoad((options) => { void load(options).catch((error) => setLoadError(getErrorMessage(error, '职位表单加载失败'))) })

  const selectTeam = useCallback((teamId: number) => {
    setSelectedTeamId(teamId)
    setActiveTeamId(teamId)
  }, [])

  const setLocation = useCallback((province: string, city: string) => {
    setExtForm((prev) => ({ ...prev, locationProvince: province, locationCity: city }))
  }, [])

  const openRegionPicker = () => {
    const { locationProvince, locationCity } = extForm
    setRegionDraft(locationProvince ? [{
      province: locationProvince === NATIONWIDE_JOB_REGION ? '' : locationProvince,
      city: locationCity || undefined,
    }] : [])
  }

  const confirmRegion = () => {
    const selected = regionDraft?.[0]
    if (selected) {
      const province = selected.province || NATIONWIDE_JOB_REGION
      const city = selected.city ?? ''
      if (province !== extForm.locationProvince || city !== (extForm.locationCity ?? '')) {
        setLocation(province, city)
      }
    }
    setRegionDraft(null)
  }

  const setPositions = useCallback((ids: (number | string)[]) => {
    setExtForm((prev) => ({ ...prev, positions: ids }))
  }, [])

  const setDeadline = (value?: string) => {
    setExtForm((prev) => ({ ...prev, deadline: value }))
  }

  const handleFinish = useCallback(async (values: any) => {
    if (!extForm.positions.length) {
      Taro.showToast({ title: '请选择招募位置', icon: 'none' })
      return
    }

    if (!agentRole && !selectedTeamId) {
      Taro.showToast({ title: '请选择发布球队', icon: 'none' })
      return
    }

    const headcount = parseInt(values.headcount)
    if (!Number.isFinite(headcount) || headcount < 1 || headcount > 20) {
      Taro.showToast({ title: '招募人数需在 1-20 之间', icon: 'none' })
      return
    }

    const salaryMin = values.salaryMin !== '' && values.salaryMin != null ? Number(values.salaryMin) : undefined
    const salaryMax = values.salaryMax !== '' && values.salaryMax != null ? Number(values.salaryMax) : undefined

    const payload: CreateJobPayload = {
      teamId: agentRole ? undefined : selectedTeamId,
      title: values.title,
      positions: extForm.positions.map((id) => Number(id)),
      headcount,
      salaryMin,
      salaryMax,
      salaryUnit: values.salaryUnit || undefined,
      locationProvince: extForm.locationProvince,
      locationCity: extForm.locationCity,
      description: values.description || undefined,
      requirements: values.requirements || undefined,
      deadline,
      status: 'published',
    }

    try {
      const job = await executeWithLoading('提交中...', async () => {
        if (isEdit) {
          const { status: _status, teamId: _teamId, ...rest } = payload
          return updateJob(jobId!, rest)
        }
        return createJob(payload)
      })
      if (!isEdit) {
        void Taro.redirectTo({ url: jobReviewSubmissionRoute(job.id) })
        return
      }
      Taro.showToast({ title: '已保存', icon: 'success' })
      setTimeout(() => Taro.navigateBack(), 800)
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '提交失败'), icon: 'none' })
    }
  }, [extForm, selectedTeamId, isEdit, jobId, deadline, agentRole])

  const handleFinishFailed = (_values: any, errors: any) => {
    const first = errors?.[0]?.message
    if (first) Taro.showToast({ title: first, icon: 'none' })
  }

  const locationDisplay = agentRole
    ? [extForm.locationProvince, extForm.locationCity].filter(Boolean).join(' ')
    : formatJobRegion(extForm)
  const positionPickerOptions = positionOptions.map((p) => ({ id: p.id, name: p.name }))

  if (loadError) return <View className="job-form__loading">{loadError}</View>
  if (!ready) return <View className="job-form__loading">加载中…</View>

  return (
    <View className="job-form">
      <View className="job-form__teams">
        <Text className="job-form__section-title">{agentRole ? '发布经纪' : '发布球队'}</Text>
        {agentRole ? <Text>{agentName}</Text> : identities.length > 0 ? (
          <View className="job-form__team-list">
            {identities.map((item) => (
              <View
                key={item.teamId}
                className={`job-form__team-chip${item.teamId === selectedTeamId ? ' job-form__team-chip--active' : ''}`}
                onClick={() => selectTeam(item.teamId)}
              >
                {item.team.teamName}
              </View>
            ))}
          </View>
        ) : (
          <Text className="job-form__empty">暂无可管理球队</Text>
        )}
      </View>

      <Form
        ref={formRef}
        labelPosition="left"
        divider
        initialValues={initialValues}
        onFinish={handleFinish}
        onFinishFailed={handleFinishFailed}
        footer={
          <Button type="primary" block onClick={() => formRef.current?.submit()}>{isEdit ? '保存' : '发布'}</Button>
        }
      >
        <Form.Item label="职位标题" name="title" required rules={[{ required: true, message: '请输入职位标题' }]}>
          <Input placeholder="如：中后卫 · 2024赛季" maxLength={60} clearable />
        </Form.Item>

        <MultiPicker
          label="招募位置"
          options={positionPickerOptions}
          value={extForm.positions}
          onChange={setPositions}
        />

        <Form.Item label="招募人数" name="headcount" required rules={[{ required: true, message: '请输入招募人数' }]}>
          <Input type="number" placeholder="1-20" />
        </Form.Item>

        <Form.Item label="薪资下限" name="salaryMin">
          <Input type="number" placeholder="选填" />
        </Form.Item>
        <Form.Item label="薪资上限" name="salaryMax">
          <Input type="number" placeholder="选填" />
        </Form.Item>
        <Form.Item label="薪资单位" name="salaryUnit">
          <Radio.Group direction="horizontal">
            <Radio value="month">月</Radio>
            <Radio value="match">场</Radio>
            <Radio value="season">季度</Radio>
          </Radio.Group>
        </Form.Item>

        {agentRole ? (
          <LocationPicker province={extForm.locationProvince} city={extForm.locationCity} title="区域" onConfirm={setLocation}>
            <Form.Item label="区域">
              <View>{locationDisplay || '请选择'}</View>
            </Form.Item>
          </LocationPicker>
        ) : (
          <Form.Item label="区域" onClick={openRegionPicker}>
            <View>{locationDisplay || '请选择'}</View>
          </Form.Item>
        )}

        <Form.Item label="资质要求" name="description">
          <TextArea placeholder="选填" maxLength={500} rows={4} showCount />
        </Form.Item>
        <Form.Item label="能力要求" name="requirements">
          <TextArea placeholder="选填" maxLength={500} rows={4} showCount />
        </Form.Item>
        <View className="job-form__deadline">
          <Picker mode="date" value={deadline ?? ''} onChange={({ detail }) => setDeadline(detail.value)}>
            <Form.Item label="截止日期">
              <View>{deadline || '请选择'}</View>
            </Form.Item>
          </Picker>
          {deadline && !savedDeadline && (
            <Button className="job-form__clear-deadline" size="small" fill="none" onClick={() => setDeadline()}>
              清除
            </Button>
          )}
        </View>
      </Form>

      <Popup visible={regionDraft !== null} position="bottom" round onClose={() => setRegionDraft(null)}>
        {regionDraft && (
          <View className="job-form__region">
            <PlayerRegionFilter single value={regionDraft} onChange={setRegionDraft} />
            <View className="job-form__region-actions">
              <Button onClick={() => setRegionDraft(null)}>取消</Button>
              <Button type="primary" onClick={confirmRegion}>确定</Button>
            </View>
          </View>
        )}
      </Popup>
    </View>
  )
}
