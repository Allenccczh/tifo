import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { ProForm, ProFormText, ProFormDigit, ProFormSelect, ProFormDateTimePicker, ProFormTextArea } from '@ant-design/pro-components'
import { Button, Space, Spin, message } from 'antd'
import { getJobDetail, createJob, editJob, auditJob } from '@/services/job'
import type { Job } from '@/types/job'

export default function JobEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNew = id === 'new'
  const [initial, setInitial] = useState<Partial<Job> & { positionsText?: string }>({})
  const [loading, setLoading] = useState(!isNew)

  useEffect(() => {
    if (isNew) return
    getJobDetail(Number(id))
      .then((detail) => {
        setInitial({
          ...detail,
          ...(detail.positions ? { positionsText: (detail.positions as number[]).join(',') } : {}),
        })
      })
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false))
  }, [id, isNew])

  const onFinish = async (values: any) => {
    const { positionsText, ...rest } = values
    const positions = typeof positionsText === 'string'
      ? positionsText.split(',').map((s: string) => Number(s.trim())).filter((n: number) => Number.isInteger(n) && n > 0)
      : Array.isArray(rest.positions) ? rest.positions : []
    const payload = { ...rest, positions }
    try {
      if (isNew) {
        await createJob(payload)
        message.success('已创建')
      } else {
        await editJob(Number(id), payload)
        message.success('已保存')
      }
      navigate('/content/jobs')
    } catch (e: any) {
      message.error(e?.message ?? '操作失败')
    }
  }

  const handleAudit = async (action: 'approve' | 'reject') => {
    const reason = action === 'reject' ? window.prompt('请输入驳回理由') : undefined
    if (action === 'reject' && !reason) return
    try {
      await auditJob(Number(id), action, reason ?? undefined)
      message.success(action === 'approve' ? '已通过' : '已驳回')
      navigate('/content/jobs')
    } catch (e: any) {
      message.error(e?.message ?? '审核失败')
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />

  return (
    <div style={{ padding: 24, background: '#fff' }}>
      <ProForm
        title={isNew ? '新建招募' : '编辑招募'}
        initialValues={initial}
        onFinish={onFinish}
        submitter={{
          render: (props) => (
            <Space>
              <Button onClick={() => navigate('/content/jobs')}>取消</Button>
              <Button type="primary" onClick={() => props.form?.submit()}>保存</Button>
              {!isNew && initial.auditStatus === 0 && (
                <>
                  <Button onClick={() => handleAudit('approve')}>通过</Button>
                  <Button danger onClick={() => handleAudit('reject')}>驳回</Button>
                </>
              )}
            </Space>
          ),
        }}
      >
        <ProFormText name="title" label="招募标题" rules={[{ required: true, max: 60 }]} />
        {initial.agent ? <div style={{ marginBottom: 24 }}>发布经纪　{initial.agent.name}</div> : <ProFormDigit
          name="teamId"
          label="发布球队 ID"
          min={1}
          rules={[{ required: isNew, message: '新建招募必须指定球队 ID' }]}
          disabled={!isNew}
        />}
        <ProFormText
          name="positionsText"
          label={initial.recruitment?.anyPosition?'位置不限':'招募位置 IDs (逗号分隔)'}
          disabled={initial.recruitment?.anyPosition}
          rules={[{ required: isNew, message: '新建招募必须填写招募位置' }]}
        />
        {initial.recruitment?.several?<p>招募人数　若干人</p>:<ProFormDigit name="headcount"  label="招募人数" min={1} max={255} rules={[{ required: true }]} />}
        <ProFormText name="locationProvince" label="所在省份" />
        <ProFormText name="locationCity" label="所在城市" />
        <ProFormDigit name="salaryMin" label="薪资下限" />
        <ProFormDigit name="salaryMax" label="薪资上限" />
        <ProFormSelect
          name="salaryUnit"
          label="薪资单位"
          valueEnum={{ month: '月', match: '场', season: '季度' }}
        />
        <ProFormTextArea name="description" label="招募说明（背景）" fieldProps={{ maxLength: 1000 }} />
        <ProFormTextArea name="requirements" label="能力要求" fieldProps={{ maxLength: 1000 }} />
        <ProFormDateTimePicker name="deadline" label="截止日期" />
        <ProFormSelect
          name="status"
          label="状态"
          valueEnum={{ draft: '草稿', published: '已发布', closed: '已关闭' }}
        />
      </ProForm>
    </div>
  )
}
