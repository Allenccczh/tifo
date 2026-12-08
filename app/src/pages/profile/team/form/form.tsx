import { useState, useCallback, useRef } from 'react'
import { View, ScrollView } from '@tarojs/components'
import Taro, { useLoad } from '@tarojs/taro'
import { Input, Form, Button, Uploader, TextArea } from '@nutui/nutui-react-taro'
import type { UploaderFileItem } from '@nutui/nutui-react-taro'
import BrandLoading from '@/components/brand-loading/brand-loading'
import AuditRejectionNotice from '@/components/audit-rejection-notice/audit-rejection-notice'
import LocationPicker from '@/components/location-picker/location-picker'
import UploadHint from '@/components/upload-hint/upload-hint'
import { uploadFile } from '@/services/file.service'
import { resolveFileUrl, toServerRelativeFileUrl } from '@/utils/request'
import { saveMyTeam, submitTeamForReview, getMyTeam } from '@/services/team.service'
import { useGuestGuard } from '@/utils/guestGuard'
import { executeWithLoading } from '@/utils/toast'
import { getErrorMessage } from '@/utils/error'
import { getCompletedUploadUrls, getPersistedUploadUrl, getPersistedUploadUrls, getSelectedFilePath } from '@/utils/uploadValue'
import { useAuthStore } from '@/stores/auth'
import { parseJsonArray, getRegistrationSubjects } from '@/utils/helpers'
import { REGISTRATION_SUBJECT_VALUES, BUSINESS_ENTITY_TYPE, UPLOAD_FORMAT_HINT, UPLOAD_MAX_SIZE_MB } from '@/utils/labels'
import type { CreateTeamPayload } from '@/types'
import './form.scss'

const DRAFT_KEY = 'teamDraft'
const IMAGE_FIELDS = [
  { key: 'galleryUrls', label: '球队相册', purpose: 'team_gallery', maxCount: 9, horizontal: false },
  { key: 'trophyWallUrls', label: '奖杯墙', purpose: 'team_trophy_wall', maxCount: 3, horizontal: true },
] as const
type ImageField = typeof IMAGE_FIELDS[number]['key']
type ImageFiles = Record<ImageField, UploaderFileItem[]>

type ExtForm = {
  locationProvince?: string
  locationCity?: string
  registrationTypes: string[]
  competitionLocationProvince?: string
  competitionLocationCity?: string
  competitionName?: string
  galleryUrls?: string[]
  trophyWallUrls?: string[]
}

const toFileItem = (url: string): UploaderFileItem => ({ uid: url, url: resolveFileUrl(url), status: 'success', name: 'image', type: 'image' })
const makeUpload = (purpose: string, label: string) => async (file: any) => {
  try {
    return { url: resolveFileUrl(await uploadFile(getSelectedFilePath(file), purpose)) }
  } catch (e) {
    Taro.showToast({ title: getErrorMessage(e, `${label}上传失败`), icon: 'none' })
    throw e
  }
}
const getStoredUploadUrl = (files: UploaderFileItem[] | undefined, label: string) => {
  const url = getPersistedUploadUrl(files, label)
  return url ? toServerRelativeFileUrl(url) : undefined
}

// Map a team record or a parsed draft (same shape) into form state.
const mapTeamSource = (source: any) => {
  return {
    extForm: {
      locationProvince: source.locationProvince,
      locationCity: source.locationCity,
      registrationTypes: getRegistrationSubjects(source),
      competitionLocationProvince: source.competitionLocationProvince,
      competitionLocationCity: source.competitionLocationCity,
      competitionName: source.competitionName ?? '',
      galleryUrls: parseJsonArray(source.galleryUrls),
      trophyWallUrls: parseJsonArray(source.trophyWallUrls),
    } as ExtForm,
    imageFiles: IMAGE_FIELDS.reduce((files, { key }) => ({ ...files, [key]: parseJsonArray(source[key]).map(toFileItem) }), {} as ImageFiles),
    initValues: {
      teamName: source.teamName ?? '',
      teamShortName: source.teamShortName ?? '',
      foundedYear: source.foundedYear ? String(source.foundedYear) : '',
      homeStadium: source.homeStadium ?? '',
      competitionName: source.competitionName ?? '',
      description: source.description ?? '',
      wechatId: source.wechatId ?? '',
      logo: source.logoUrl ? [toFileItem(source.logoUrl)] : [],
      businessLicense: source.businessLicenseUrl ? [toFileItem(source.businessLicenseUrl)] : [],
      socialQr: source.socialQrUrl ? [toFileItem(source.socialQrUrl)] : [],
    } as Record<string, any>,
  }
}

export default function TeamFormPage() {
  const [extForm, setExtForm] = useState<ExtForm>({ registrationTypes: [] })
  const [isEdit, setIsEdit] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const submittingRef = useRef(false)
  const [auditStatus, setAuditStatus] = useState(0)
  const [rejectReason, setRejectReason] = useState<string | undefined>()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [initValues, setInitValues] = useState<Record<string, any>>({})
  const [imageFiles, setImageFiles] = useState<ImageFiles>({ galleryUrls: [], trophyWallUrls: [] })
  const { checkGuest } = useGuestGuard()
  const refreshAuth = useAuthStore((s) => s.refreshAuth)
  const activateRole = useAuthStore((s) => s.activateRole)
  const formRef = useRef<any>(null)

  const loadTeam = async () => {
    setLoading(true)
    setLoadError('')
    try {
      try {
        const team = await getMyTeam()
        setIsEdit(true)
        setAuditStatus(team.auditStatus ?? 0)
        setRejectReason(team.rejectReason)
        const mapped = mapTeamSource(team)
        setExtForm(mapped.extForm)
        setInitValues(mapped.initValues)
        setImageFiles(mapped.imageFiles)
      } catch (error) {
        if (!(error instanceof Error) || !('statusCode' in error) || error.statusCode !== 404) throw error
        const draft = Taro.getStorageSync(DRAFT_KEY)
        if (draft) {
          try {
            const parsed: any = JSON.parse(draft)
            const mapped = mapTeamSource(parsed)
            setExtForm(mapped.extForm)
            setInitValues(mapped.initValues)
            setImageFiles(mapped.imageFiles)
          } catch {}
        }
      }
    } catch (e) {
      setLoadError(getErrorMessage(e, '加载失败，请稍后重试'))
    } finally {
      setLoading(false)
    }
  }

  useLoad(async () => {
    if (await checkGuest()) return
    await loadTeam()
  })

  const set = useCallback((key: keyof ExtForm, value: any) => {
    setExtForm((prev) => {
      const next = { ...prev, [key]: value }
      Taro.setStorageSync(DRAFT_KEY, JSON.stringify(next))
      return next
    })
  }, [])

  const handleFinish = useCallback(async (values: any) => {
    if (loading || loadError || submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    let saved = false
    try {
      const hasBusinessEntity = extForm.registrationTypes.includes(BUSINESS_ENTITY_TYPE)
      const payload: CreateTeamPayload = {
        teamName: values.teamName,
        teamShortName: values.teamShortName || undefined,
        foundedYear: values.foundedYear ? parseInt(values.foundedYear) : undefined,
        homeStadium: values.homeStadium || undefined,
        locationProvince: extForm.locationProvince,
        locationCity: extForm.locationCity,
        registrationTypes: extForm.registrationTypes,
        hasBusinessEntity,
        businessLicenseUrl: getStoredUploadUrl(values.businessLicense, '证明文件'),
        competitionLocationProvince: extForm.competitionLocationProvince || null,
        competitionLocationCity: extForm.competitionLocationCity || null,
        competitionName: values.competitionName?.trim() || null,
        description: values.description || undefined,
        wechatId: values.wechatId || null,
        socialQrUrl: getStoredUploadUrl(values.socialQr, '社交二维码'),
        ...IMAGE_FIELDS.reduce((urls, { key, label }) => ({ ...urls, [key]: getPersistedUploadUrls(imageFiles[key], label)?.map(toServerRelativeFileUrl) }), {} as Pick<CreateTeamPayload, ImageField>),
        logoUrl: getStoredUploadUrl(values.logo, '球队Logo'),
      }

      await executeWithLoading('提交中...', async () => {
        const team = await saveMyTeam(payload)
        saved = true
        setAuditStatus(team.auditStatus ?? 0)
        setRejectReason(team.rejectReason)
        if (!isEdit) {
          await activateRole('team')
          setIsEdit(true)
        }
        await refreshAuth()
        await submitTeamForReview()
      })
      Taro.removeStorageSync(DRAFT_KEY)
      Taro.redirectTo({ url: '/pages/profile/team/result/result' })
    } catch (e) {
      submittingRef.current = false
      setSubmitting(false)
      const message = getErrorMessage(e, '提交失败')
      Taro.showToast({ title: saved ? `资料已保存，提交审核失败：${message}` : message, icon: 'none' })
    }
  }, [extForm, imageFiles, isEdit, refreshAuth, activateRole, loading, loadError])

  const handleFinishFailed = (_values: any, errors: any) => {
    const first = errors?.[0]?.message
    if (first) Taro.showToast({ title: first, icon: 'none' })
  }

  if (loading) return <BrandLoading title="正在召集团队资料" description="球队名称、资质和图库会先在这张品牌面板里集合完成。" />
  if (loadError) return (
    <View className="page-container">
      <View>{loadError}</View>
      <Button type="primary" block onClick={loadTeam}>重新加载</Button>
    </View>
  )

  const locationDisplay = [extForm.locationProvince, extForm.locationCity].filter(Boolean).join(' ')
  const competitionLocationDisplay = [extForm.competitionLocationProvince, extForm.competitionLocationCity].filter(Boolean).join(' ')

  return (
    <View className="page-container team-form">
      <AuditRejectionNotice auditStatus={auditStatus} rejectReason={rejectReason} />
      <Form
        ref={formRef}
        labelPosition="left"
        divider
        initialValues={initValues}
        onFinish={handleFinish}
        onFinishFailed={handleFinishFailed}
        footer={
          <View className="team-form__footer">
            <Button type="primary" block loading={submitting} disabled={submitting} onClick={() => formRef.current?.submit()}>保存并提交审核</Button>
          </View>
        }
      >
        {/* 基本信息 */}
        <Form.Item label="球队Logo" name="logo">
          <Uploader upload={makeUpload('logo', '球队Logo')} maxCount={1} />
        </Form.Item>
        <UploadHint />
        <Form.Item label="球队名称" name="teamName" required rules={[{ required: true, message: '请输入球队名称' }]}>
          <Input placeholder="请输入球队全称" clearable />
        </Form.Item>
        <Form.Item label="简称" name="teamShortName">
          <Input placeholder="选填" clearable />
        </Form.Item>
        <Form.Item label="成立年份" name="foundedYear">
          <Input type="number" placeholder="如：2010" />
        </Form.Item>
        <Form.Item label="主场" name="homeStadium">
          <Input placeholder="选填" clearable />
        </Form.Item>
        <LocationPicker
          province={extForm.locationProvince}
          city={extForm.locationCity}
          onConfirm={(p, c) => {
            set('locationProvince', p)
            set('locationCity', c)
          }}
        >
          <Form.Item label="所在地">
            <View>{locationDisplay || '请选择'}</View>
          </Form.Item>
        </LocationPicker>
        <Form.Item label="简介" name="description">
          <TextArea placeholder="选填，介绍你的球队" maxLength={200} rows={4} showCount />
        </Form.Item>
        <Form.Item label="微信号" name="wechatId">
          <Input placeholder="选填，输入微信号" maxLength={64} clearable />
        </Form.Item>
        <Form.Item label="社交二维码">
          <View>
            <Form.Item name="socialQr" noStyle>
              <Uploader upload={makeUpload('social_qr', '社交二维码')} maxCount={1} />
            </Form.Item>
            <UploadHint />
          </View>
        </Form.Item>
        {IMAGE_FIELDS.map(({ key, label, purpose, maxCount, horizontal }) => {
          const uploader = (
            <Uploader
              upload={makeUpload(purpose, label)}
              maxCount={maxCount}
              multiple={horizontal}
              maxFileSize={UPLOAD_MAX_SIZE_MB * 1024 * 1024}
              accept="image/jpeg,image/png,image/webp,image/gif"
              onOversize={() => Taro.showToast({ title: `单张图片不能超过 ${UPLOAD_MAX_SIZE_MB}MB`, icon: 'none' })}
              value={imageFiles[key]}
              style={horizontal ? { flexWrap: 'nowrap', width: `${Math.min(imageFiles[key].length + 1, maxCount) * 110}px` } : undefined}
              onChange={(files) => {
                const next = files ?? []
                setImageFiles((prev) => ({ ...prev, [key]: next }))
                set(key, getCompletedUploadUrls(next).map(toServerRelativeFileUrl))
              }}
            />
          )
          return (
            <Form.Item key={key} label={label}>
              <View>
                {horizontal ? <ScrollView scrollX className="team-form__image-scroll">{uploader}</ScrollView> : uploader}
                <UploadHint text={horizontal ? `${UPLOAD_FORMAT_HINT}，最多 ${maxCount} 张` : undefined} />
              </View>
            </Form.Item>
          )
        })}

        {/* 注册信息 */}
        <Form.Item label="注册主体">
          <View style={{ display: 'flex', flexWrap: 'wrap' }}>
            {REGISTRATION_SUBJECT_VALUES.map((t) => {
              const selected = extForm.registrationTypes.includes(t)
              return (
                <Button
                  key={t}
                  size="small"
                  type={selected ? 'info' : 'default'}
                  style={{ margin: '4px' }}
                  onClick={() => {
                    const cur = extForm.registrationTypes
                    set('registrationTypes', selected ? cur.filter((x) => x !== t) : [...cur, t])
                  }}
                >
                  {t}
                </Button>
              )
            })}
          </View>
        </Form.Item>
        <Form.Item label="证明文件">
          <View>
            <Form.Item name="businessLicense" noStyle>
              <Uploader upload={makeUpload('business_license', '证明文件')} maxCount={1} />
            </Form.Item>
            <UploadHint />
            <UploadHint className="team-form__certification-hint" text="上传电子营业执照等证明文件获得v字认证" />
          </View>
        </Form.Item>

        {/* 详情 */}
        <LocationPicker
          province={extForm.competitionLocationProvince}
          city={extForm.competitionLocationCity}
          title="参赛地点"
          clearable
          onConfirm={(p, c) => {
            set('competitionLocationProvince', p)
            set('competitionLocationCity', c)
          }}
        >
          <Form.Item label="参赛地点">
            <View>{competitionLocationDisplay || '请选择'}</View>
          </Form.Item>
        </LocationPicker>
        <Form.Item label="赛事名称" name="competitionName">
          <Input
            placeholder="请输入赛事名称"
            maxLength={100}
            onChange={(v) => set('competitionName', v)}
            clearable
          />
        </Form.Item>
      </Form>

    </View>
  )
}
