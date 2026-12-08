import { useRef, useState } from 'react'
import Taro, { useLoad } from '@tarojs/taro'
import { View, Text } from '@tarojs/components'
import { Button, Cell, CellGroup, Input, Radio, Space, TextArea, Uploader } from '@nutui/nutui-react-taro'
import type { UploaderFileItem } from '@nutui/nutui-react-taro'
import AuditRejectionNotice from '@/components/audit-rejection-notice/audit-rejection-notice'
import LocationPicker from '@/components/location-picker/location-picker'
import { getMyAgent, previewAgentProof, submitAgent, uploadAgentProof } from '@/services/agent.service'
import { uploadFile } from '@/services/file.service'
import { useAuthStore } from '@/stores/auth'
import { AGENT_SUBJECT_LABELS, type AgentSubject, type SubmitAgent } from '@/types/agent'
import { getErrorMessage } from '@/utils/error'
import { useGuestGuard } from '@/utils/guestGuard'
import { resolveFileUrl, toServerRelativeFileUrl } from '@/utils/request'
import { getPersistedUploadUrls, getSelectedFilePath } from '@/utils/uploadValue'
import './form.scss'

const empty: SubmitAgent = {
  subjectType: 'individual', name: '', locationProvince: '', locationCity: '', resources: [], galleryUrls: [],
}
const files = (urls: string[]): UploaderFileItem[] => urls.map((url) => ({
  uid: url, url: resolveFileUrl(url), status: 'success', name: 'image', type: 'image',
}))

export default function AgentForm() {
  const [form, setForm] = useState(empty)
  const [year, setYear] = useState('')
  const [qr, setQr] = useState<UploaderFileItem[]>([])
  const [gallery, setGallery] = useState<UploaderFileItem[]>([])
  const [reason, setReason] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [saving, setSaving] = useState(false)
  const lock = useRef(false)
  const { checkGuest } = useGuestGuard()
  const activeRole = useAuthStore(s => s.activeRole)
  const activateRole = useAuthStore(s => s.activateRole)
  const company = form.subjectType === 'company'
  const nameLabel = company ? '公司名称' : '姓名'
  const showError = (error: unknown, fallback: string) =>
    Taro.showToast({ title: getErrorMessage(error, fallback), icon: 'none' })
  const set = <K extends keyof SubmitAgent>(key: K, value: SubmitAgent[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const load = async () => {
    setLoading(true)
    setLoadError('')
    try {
      const profile = await getMyAgent()
      const { subjectType, name, locationProvince, locationCity, resources, nationality, gender, foundedYear,
        description, socialQrUrl, galleryUrls, proofFileId } = profile
      setForm({ subjectType, name, locationProvince, locationCity, resources, nationality, gender, foundedYear,
        description, socialQrUrl, galleryUrls, proofFileId })
      setYear(String(profile.foundedYear ?? ''))
      setQr(files(profile.socialQrUrl ? [profile.socialQrUrl] : []))
      setGallery(files(profile.galleryUrls))
      setReason(profile.auditStatus === 2 ? profile.rejectReason || '' : '')
    } catch (error) {
      if ((error as { statusCode?: number })?.statusCode !== 404) setLoadError(getErrorMessage(error, '资料加载失败'))
    } finally {
      setLoading(false)
    }
  }

  useLoad(async () => { if (!await checkGuest()) await load() })

  async function uploadProof() {
    if (lock.current) return
    lock.current = true
    setSaving(true)
    try {
      const selected = await Taro.chooseImage({ count: 1 }).catch(() => null)
      if (selected?.tempFilePaths[0]) set('proofFileId', await uploadAgentProof(selected.tempFilePaths[0]))
    } catch (error) {
      showError(error, '证明图片上传失败')
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  const uploadImage = (purpose: string) => async (file: File) => {
    try {
      const path = getSelectedFilePath(file as File & { tempFilePath?: string; path?: string })
      const url = resolveFileUrl(await uploadFile(path, purpose))
      return { url, uid: url, status: 'success' as const, name: file.name, type: 'image' }
    } catch (error) {
      showError(error, '图片上传失败')
      throw error
    }
  }

  function changeSubject(subjectType: AgentSubject) {
    setYear('')
    setForm((current) => ({
      ...current, subjectType, name: '', nationality: null, gender: null, foundedYear: null, proofFileId: null,
    }))
  }

  function move(index: number, offset: number) {
    const resources = [...form.resources]
    const target = index + offset
    if (target < 0 || target >= resources.length) return
    const moved = resources[index]
    resources[index] = resources[target]
    resources[target] = moved
    set('resources', resources)
  }

  async function submit() {
    if (lock.current) return
    lock.current = true
    setSaving(true)
    let submitted = false
    try {
      if (!form.name.trim()) throw new Error(`请填写${nameLabel}`)
      if (!form.locationProvince || !form.locationCity) throw new Error('请选择所在地')
      if (company && !form.proofFileId) throw new Error('请上传证明图片')
      if (company && year && (!/^\d{4}$/.test(year) || Number(year) < 1900 || Number(year) > new Date().getFullYear())) {
        throw new Error('请填写有效的成立年份')
      }
      await submitAgent({
        ...form, foundedYear: company && year ? Number(year) : null,
        socialQrUrl: (getPersistedUploadUrls(qr, '社交二维码') ?? []).map(toServerRelativeFileUrl)[0] || null,
        galleryUrls: (getPersistedUploadUrls(gallery, '展示相册') ?? []).map(toServerRelativeFileUrl),
      })
      submitted = true
      if (activeRole !== 'agent') await activateRole('agent')
      await Taro.redirectTo({ url: '/pages/profile/agent/result' })
    } catch (error) {
      showError(error, submitted ? '资料已提交，请返回我的切换角色' : '提交审核失败')
    } finally {
      lock.current = false
      setSaving(false)
    }
  }

  if (loading) return <View className='page-container'>加载中…</View>
  if (loadError) return <View className='page-container'><Text>{loadError}</Text><Button onClick={load}>重新加载</Button></View>

  return (
    <View className='page-container agent-form'>
      <AuditRejectionNotice auditStatus={reason ? 2 : 0} rejectReason={reason} />
      <CellGroup title='经纪基础信息'>
        <Cell title='注册主体' extra={
          <Radio.Group value={form.subjectType} direction='horizontal' onChange={(value) => changeSubject(value as AgentSubject)}>
            {Object.entries(AGENT_SUBJECT_LABELS).map(([value, label]) => <Radio key={value} value={value}>{label}</Radio>)}
          </Radio.Group>
        } />
        <Cell title={nameLabel} extra={<Input value={form.name} maxLength={100} placeholder={`请输入${nameLabel}`} onChange={(v) => set('name', v)} />} />
        {company ? (
          <Cell title='成立年份' extra={<Input type='number' maxLength={4} value={year} placeholder='选填' onChange={setYear} />} />
        ) : (
          <>
            <Cell title='国籍' extra={<Input value={form.nationality || ''} maxLength={50} placeholder='如：中国' onChange={(v) => set('nationality', v)} />} />
            <Cell title='性别' extra={
              <Radio.Group direction='horizontal' value={String(form.gender ?? '')} onChange={(value) => set('gender', Number(value) || null)}>
                <Radio value=''>不填写</Radio><Radio value='1'>男</Radio><Radio value='2'>女</Radio>
              </Radio.Group>
            } />
          </>
        )}
        <LocationPicker province={form.locationProvince} city={form.locationCity}
          onConfirm={(locationProvince, locationCity) => setForm((prev) => ({ ...prev, locationProvince, locationCity }))}>
          <Cell title='所在地' extra={[form.locationProvince, form.locationCity].filter(Boolean).join(' ') || '请选择'} />
        </LocationPicker>
      </CellGroup>
      <CellGroup title='赛事球队资源（熟悉度从高到低）'>
        {form.resources.map((value, index) => (
          <Cell key={index}>
            <View className='agent-form__resource'>
              <Input value={value} placeholder='赛事或球队名称' maxLength={100}
                onChange={(next) => set('resources', form.resources.map((resource, i) => i === index ? next : resource))} />
              <Space>
                <Button size='mini' disabled={index === 0} onClick={() => move(index, -1)}>上移</Button>
                <Button size='mini' disabled={index === form.resources.length - 1} onClick={() => move(index, 1)}>下移</Button>
                <Button size='mini' onClick={() => set('resources', form.resources.filter((_, i) => i !== index))}>删除</Button>
              </Space>
            </View>
          </Cell>
        ))}
        <Cell title='添加资源' onClick={() => set('resources', [...form.resources, ''])} />
      </CellGroup>
      <CellGroup title='介绍与图片'>
        <Cell><TextArea value={form.description || ''} onChange={(value) => set('description', value)} placeholder='简介（选填）' maxLength={200} showCount /></Cell>
        <Cell title='社交二维码' extra={<Uploader value={qr} maxCount={1} onChange={setQr} upload={uploadImage('agent_social_qr')} />} />
        <Cell title='展示相册' extra={<Uploader value={gallery} maxCount={9} onChange={setGallery} upload={uploadImage('agent_gallery')} />} />
        {company && <Cell title='证明文件' extra={
          <Space>
            {!!form.proofFileId && <Button size='small' onClick={() => previewAgentProof(form.proofFileId!).catch((e) => showError(e, '预览失败'))}>预览</Button>}
            <Button size='small' onClick={uploadProof} disabled={saving}>{form.proofFileId ? '更换图片' : '上传图片'}</Button>
          </Space>
        } />}
      </CellGroup>
      <Button type='primary' block loading={saving} disabled={saving} onClick={submit}>保存并提交审核</Button>
    </View>
  )
}
