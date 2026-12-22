import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ProForm,
  ProFormText,
  ProFormDigit,
  ProFormSelect,
  ProFormSwitch,
  ProFormDateTimePicker,
  ProFormDependency,
  type ProFormInstance,
} from '@ant-design/pro-components'
import { Button, Form, Space, Spin, message } from 'antd'
import { getAdBannerDetail, createAdBanner, editAdBanner } from '@/services/ad-banner'
import { getTeams } from '@/services/admin'
import { getJobs } from '@/services/job'
import type { AdBanner } from '@/types/ad-banner'
import ImageUrlUpload from '@/components/image-url-upload/image-url-upload'
import { AD_BANNER_LINK_TYPE_MAP } from '@/utils/constants'

export default function AdBannerEditPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const isNew = id === 'new'
  const [initial, setInitial] = useState<Partial<AdBanner>>({})
  const [loading, setLoading] = useState(!isNew)
  const formRef = useRef<ProFormInstance | undefined>(undefined)

  useEffect(() => {
    if (isNew) return
    getAdBannerDetail(Number(id))
      .then((detail) => setInitial(detail))
      .catch(() => message.error('加载失败'))
      .finally(() => setLoading(false))
  }, [id, isNew])

  const onFinish = async (values: any) => {
    try {
      const payload = { ...values, linkValue: values.linkType === 'none' ? '' : String(values.linkValue ?? '') }
      if (isNew) {
        await createAdBanner(payload)
        message.success('已创建')
      } else {
        await editAdBanner(Number(id), payload)
        message.success('已保存')
      }
      navigate('/content/ad-banners')
    } catch (e: any) {
      message.error(e?.message ?? '操作失败')
    }
  }

  if (loading) return <Spin size="large" style={{ display: 'block', margin: '100px auto' }} />

  return (
    <div style={{ padding: 24, background: '#fff' }}>
      <ProForm
        title={isNew ? '新建广告位' : '编辑广告位'}
        formRef={formRef}
        initialValues={initial}
        onFinish={onFinish}
        submitter={{
          render: (props) => (
            <Space>
              <Button onClick={() => navigate('/content/ad-banners')}>取消</Button>
              <Button type="primary" onClick={() => props.form?.submit()}>保存</Button>
            </Space>
          ),
        }}
      >
        <Form.Item
          name="imageUrl"
          label="图片"
          rules={[{ required: true, message: '请上传图片' }, { max: 500 }]}
        >
          <ImageUrlUpload purpose="ad_banner" />
        </Form.Item>
        <ProFormSelect
          name="linkType"
          label="跳转类型"
          valueEnum={AD_BANNER_LINK_TYPE_MAP}
          rules={[{ required: true }]}
          fieldProps={{
            onChange: () => formRef.current?.setFieldValue('linkValue', undefined),
          }}
        />
        <ProFormDependency name={['linkType']}>
          {({ linkType }) => {
            if (linkType === 'none') return null
            if (linkType === 'page') {
              return (
                <ProFormSelect
                  name="linkValue"
                  label="跳转页面"
                  rules={[{ required: true, message: '请选择页面' }]}
                  options={[
                    { label: '拉新奖励', value: '/pages/common/referral/referral' },
                    { label: '关注与联系（客服）', value: '/pages/common/contact/contact' },
                    { label: '我们是谁', value: '/pages/common/introduction/about' },
                    { label: '使用手册', value: '/pages/common/introduction/manual' },
                    { label: '让更多人看见你', value: '/pages/common/introduction/visibility' },
                    { label: '找踢介绍（旧入口）', value: '/pages/common/introduction/introduction' },
                  ]}
                />
              )
            }
            if (linkType === 'team') {
              return (
                <ProFormSelect
                  name="linkValue"
                  label="跳转值（球队）"
                  rules={[{ required: true, message: '请选择球队' }]}
                  fieldProps={{ showSearch: true, optionFilterProp: 'label' }}
                  request={async () => {
                    const res = await getTeams({ pageSize: 200 })
                    return res.items.map((t) => ({
                      label: `${t.teamName} (#${t.id})`,
                      value: String(t.id),
                    }))
                  }}
                />
              )
            }
            if (linkType === 'job') {
              return (
                <ProFormSelect
                  name="linkValue"
                  label="跳转值（职位）"
                  rules={[{ required: true, message: '请选择职位' }]}
                  fieldProps={{ showSearch: true, optionFilterProp: 'label' }}
                  request={async () => {
                    const res = await getJobs({ pageSize: 200 })
                    return res.items.map((j) => ({
                      label: `${j.title}${j.team?.teamName ? ` · ${j.team.teamName}` : ''} (#${j.id})`,
                      value: String(j.id),
                    }))
                  }}
                />
              )
            }
            return (
              <ProFormText
                name="linkValue"
                label="跳转值（外链 URL）"
                placeholder="https://..."
                rules={[{ required: true, message: '请输入外链 URL' }]}
              />
            )
          }}
        </ProFormDependency>
        <ProFormDigit name="sortOrder" label="排序" min={0} />
        <ProFormSwitch name="enabled" label="是否启用" />
        <ProFormDateTimePicker name="startAt" label="开始时间" />
        <ProFormDateTimePicker name="endAt" label="结束时间" />
      </ProForm>
    </div>
  )
}
