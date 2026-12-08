import { useEffect, useRef, useState } from 'react'
import { View, Canvas, Text, Image } from '@tarojs/components'
import Taro, { useDidShow, useLoad, useResize, useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { Button, Switch } from '@nutui/nutui-react-taro'
import { getMyPlayer, getPlayerById, patchMyPlayer } from '@/services/player.service'
import { getMyTeam, getTeamById } from '@/services/team.service'
import { getCardTemplates } from '@/services/card.service'
import { uploadFile } from '@/services/file.service'
import { drawStatusCard, getCardImagePath } from '../../../../utils/canvas'
import { CARD_WIDTH, CARD_HEIGHT } from '@/utils/card/theme'
import { ensureAlbumScope, isUserCancel } from '@/utils/share'
import { resolveFileUrl } from '@/utils/request'
import { useGuestGuard } from '@/utils/guestGuard'
import { getErrorMessage } from '@/utils/error'
import { authStore } from '@/stores/auth'
import { UserType } from '@/types'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import type { CardFieldKey, TeamCardFieldKey, CardTemplate, StatusCardSubject } from '@/types'
import { DEFAULT_FIELDS, DEFAULT_TEAM_FIELDS, FIELD_STORAGE_KEYS, readStatusCardFields, readTeamStatusCardFields } from './field-storage'
import './preview.scss'

const CANVAS_ID = 'playerCard'
const isWeapp = process.env.TARO_ENV === 'weapp'

const FIELD_ITEMS: Array<{ key: CardFieldKey; label: string; hint: string }> = [
  { key: 'metrics', label: '基础指标', hint: '身高、体重、惯用脚、常驻地' },
  { key: 'status', label: '竞技状态', hint: '现役状态、可约类型、赛事类型' },
  { key: 'tactics', label: '战术画像', hint: '战术角色、联赛经历、国字号经历' },
  { key: 'highlights', label: '高光履历', hint: '职业、业余、校园高光' },
  { key: 'careers', label: '最近履历', hint: '最近三段球队经历' },
]

const TEAM_FIELD_ITEMS: Array<{ key: TeamCardFieldKey; label: string; hint: string }> = [
  { key: 'teamShortName', label: '球队简称', hint: '上方主标题' },
  { key: 'teamName', label: '球队名称', hint: '下方完整名称' },
  { key: 'basics', label: '基础信息', hint: '成立年份、所在地' },
  { key: 'registration', label: '注册主体', hint: '球队注册主体类型' },
  { key: 'competition', label: '参赛信息', hint: '赛事名称、参赛地点' },
  { key: 'description', label: '球队简介', hint: '球队介绍' },
  { key: 'trophyWall', label: '奖杯墙', hint: '最多三张奖杯图片' },
  { key: 'contact', label: '社交二维码', hint: '扫码联系球队' },
]

export default function CardPreviewPage() {
  const [drawn, setDrawn] = useState(false)
  const [subject, setSubject] = useState<StatusCardSubject | null>(null)
  const [canvasWidth, setCanvasWidth] = useState(0)
  const [canvasHeight, setCanvasHeight] = useState(CARD_HEIGHT)
  const player = subject?.kind === 'player' ? subject.profile : null
  const fields: Partial<Record<CardFieldKey | TeamCardFieldKey, boolean>> = subject?.fields ?? {}
  const [template, setTemplate] = useState<CardTemplate | null>(null)
  const [readonly, setReadonly] = useState(false)
  const [emptyText, setEmptyText] = useState('')
  const [updatingPhoto, setUpdatingPhoto] = useState(false)
  const updatingPhotoRef = useRef(false)
  const shareImagePathRef = useRef('')
  const drawId = useRef(0)
  const renderQueue = useRef<Promise<void>>(Promise.resolve())
  const readonlyRef = useRef(false)
  const ownerTypeRef = useRef<number>()
  const drawTimer = useRef<ReturnType<typeof setTimeout>>()
  const { checkGuest } = useGuestGuard()

  const getShareContent = () => ({
    title: subject?.kind === 'team'
      ? `${subject.profile.teamName}的球队状态图 · 踢否 TiFo`
      : `${player?.realName || '我'}的球员状态图 · 找踢 Find Team`,
    ...(shareImagePathRef.current ? { imageUrl: shareImagePathRef.current } : {}),
  })

  useShareAppMessage(() => ({ ...getShareContent(), path: '/pages/home/home' }))
  useShareTimeline(getShareContent)

  const redraw = async (
    nextSubject = subject,
    nextTemplate = template,
  ) => {
    if (!nextSubject || !nextTemplate) return
    const currentDraw = ++drawId.current
    const isCurrent = () => currentDraw === drawId.current && (readonlyRef.current || authStore.getState().userType === ownerTypeRef.current)
    setDrawn(false)
    shareImagePathRef.current = ''
    const render = async () => {
      if (!isCurrent()) return
      try {
        const width = await new Promise<number>((resolve) => {
          Taro.createSelectorQuery().select(`#${CANVAS_ID}`).boundingClientRect((rect: any) => resolve(rect?.width ?? 0)).exec()
        })
        if (!width) throw new Error('无法读取画布宽度')
        setCanvasWidth(width)
        await new Promise<void>((resolve) => Taro.nextTick(resolve))
        if (!isCurrent()) return
        const height = await drawStatusCard(CANVAS_ID, nextSubject, nextTemplate.configJson)
        if (!isCurrent()) return
        setCanvasHeight(height)
        setDrawn(true)
        try {
          const path = await getCardImagePath(CANVAS_ID)
          if (isCurrent()) shareImagePathRef.current = path
        } catch {
          // 转发封面缓存失败不影响预览，忽略
        }
      } catch (err) {
        if (!isCurrent()) return
        setEmptyText('状态图绘制失败，请稍后重试')
        Taro.showToast({ title: getErrorMessage(err, '绘制失败'), icon: 'none' })
      }
    }
    renderQueue.current = renderQueue.current.then(render, render)
    await renderQueue.current
  }

  useEffect(() => () => {
    drawId.current += 1
    clearTimeout(drawTimer.current)
  }, [])

  useResize(() => { if (subject && template) void redraw() })

  useDidShow(() => {
    if (subject && !readonly && authStore.getState().userType !== ownerTypeRef.current) {
      drawId.current += 1
      setDrawn(false)
      shareImagePathRef.current = ''
      setEmptyText('身份已切换，请重新打开状态图')
    }
  })

  useLoad(async (options) => {
    if (await checkGuest()) {
      return
    }

    const userType = authStore.getState().userType
    const templateId = Number(options.templateId)
    const playerId = Number(options.playerId)
    const teamId = Number(options.teamId)
    const validId = (id: number) => Number.isInteger(id) && id > 0
    if ((options.playerId !== undefined && !validId(playerId)) || (options.teamId !== undefined && !validId(teamId)) || (options.playerId !== undefined && options.teamId !== undefined)) {
      setEmptyText('状态图参数无效')
      return
    }
    const readonlyPreview = validId(playerId) || validId(teamId)
    const isTeam = validId(teamId) || (!readonlyPreview && userType === UserType.Team)
    readonlyRef.current = readonlyPreview
    ownerTypeRef.current = userType
    setReadonly(readonlyPreview)
    try {
      const [nextSubject, templates] = await Promise.all([
        isTeam
          ? (readonlyPreview ? getTeamById(teamId) : getMyTeam()).then((profile): StatusCardSubject => ({ kind: 'team', profile, fields: readonlyPreview ? DEFAULT_TEAM_FIELDS : readTeamStatusCardFields() }))
          : (readonlyPreview ? getPlayerById(playerId) : getMyPlayer()).then((profile): StatusCardSubject => {
            if (!profile) throw new Error('球员档案不存在')
            return { kind: 'player', profile, fields: readonlyPreview ? DEFAULT_FIELDS : readStatusCardFields() }
          }),
        getCardTemplates(),
      ])
      if (!readonlyPreview && authStore.getState().userType !== userType) {
        setEmptyText('身份已切换，请重新打开状态图')
        return
      }
      const t = options.templateId === undefined ? templates[0] : templates.find((x) => x.id === templateId)
      if (!t) {
        setEmptyText(templates.length ? '所选模板已不可用，请重新选择' : '暂无模板')
        return
      }
      setSubject(nextSubject)
      setTemplate(t)
      setEmptyText('')
      drawTimer.current = setTimeout(() => redraw(nextSubject, t), 300)
    } catch {
      setEmptyText(isTeam
        ? readonlyPreview ? '球队档案不存在或暂不可查看' : '请先完善球队档案'
        : readonlyPreview ? '球员档案不存在或已下架' : '请先切换为球员并完善档案')
    }
  })

  const handleFieldChange = async (key: CardFieldKey | TeamCardFieldKey, checked: boolean) => {
    if (!subject) return
    const nextSubject = { ...subject, fields: { ...subject.fields, [key]: checked } } as StatusCardSubject
    setSubject(nextSubject)
    Taro.setStorageSync(FIELD_STORAGE_KEYS[subject.kind], JSON.stringify(nextSubject.fields))
    await redraw(nextSubject)
  }

  const updatePhoto = async (url: string) => {
    // Patch only posterPhotoUrl — does not touch auditStatus.
    await patchMyPlayer({ posterPhotoUrl: url })
    if (subject?.kind !== 'player') return
    const nextSubject = { ...subject, profile: { ...subject.profile, posterPhotoUrl: url } }
    setSubject(nextSubject)
    await redraw(nextSubject, template)
    Taro.showToast({ title: url ? '海报照片已更新' : '海报照片已删除', icon: 'success' })
  }

  const handleUploadPhoto = async () => {
    if (updatingPhotoRef.current) return
    updatingPhotoRef.current = true
    setUpdatingPhoto(true)
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] })
      const filePath = res.tempFilePaths?.[0]
      if (!filePath) return
      const url = await uploadFile(filePath, 'poster_photo')
      await updatePhoto(url)
    } catch (e) {
      if (!isUserCancel(e)) {
        Taro.showToast({ title: getErrorMessage(e, '上传失败'), icon: 'none' })
      }
    } finally {
      updatingPhotoRef.current = false
      setUpdatingPhoto(false)
    }
  }

  const handleRemovePhoto = async () => {
    if (updatingPhotoRef.current || !player?.posterPhotoUrl) return
    updatingPhotoRef.current = true
    setUpdatingPhoto(true)
    try {
      await updatePhoto('')
    } catch (e) {
      Taro.showToast({ title: getErrorMessage(e, '删除失败'), icon: 'none' })
    } finally {
      updatingPhotoRef.current = false
      setUpdatingPhoto(false)
    }
  }

  const handleSave = async () => {
    try {
      const filePath = await getCardImagePath(CANVAS_ID)
      if (!isWeapp) {
        // H5 无相册写入能力，改为预览，用户可长按保存
        await Taro.previewImage({ current: filePath, urls: [filePath] })
        return
      }
      if (!(await ensureAlbumScope())) return
      await Taro.saveImageToPhotosAlbum({ filePath })
      Taro.showToast({ title: '已保存到相册', icon: 'success' })
    } catch (e) {
      if (!isUserCancel(e)) {
        Taro.showToast({ title: getErrorMessage(e, '保存失败'), icon: 'none' })
      }
    }
  }

  const handleShare = async () => {
    try {
      const path = await getCardImagePath(CANVAS_ID)
      const canShareImage =
        isWeapp && typeof Taro.showShareImageMenu === 'function' && Taro.canIUse?.('showShareImageMenu')
      if (canShareImage) {
        const shareOptions = { path, entrancePath: '/pages/profile/profile' }
        await Taro.showShareImageMenu(shareOptions)
      } else {
        // H5 / 旧基础库降级为预览，用户可长按转发或保存
        await Taro.previewImage({ current: path, urls: [path] })
      }
    } catch (e) {
      if (!isUserCancel(e)) {
        Taro.showToast({ title: getErrorMessage(e, '转发失败'), icon: 'none' })
      }
    }
  }

  if (emptyText) {
    return <TifoEmpty description={emptyText} />
  }

  return (
    <View className="card-preview page-container">
      <Canvas
        id={CANVAS_ID}
        type="2d"
        className="card-preview__canvas"
        style={{ height: `${canvasWidth * canvasHeight / CARD_WIDTH}px` }}
      />
      {drawn && (
        <View className="card-preview__actions">
          <Button type="primary" className="card-preview__action" disabled={updatingPhoto} onClick={handleSave}>保存到相册</Button>
          <Button type="primary" fill="outline" className="card-preview__action" disabled={updatingPhoto} onClick={handleShare}>转发到微信</Button>
        </View>
      )}
      {!readonly && drawn && subject?.kind === 'player' && (
        <View className="card-preview__photo">
          <View className="card-preview__photo-copy" onClick={handleUploadPhoto}>
            <Text className="card-preview__field-label">海报照片</Text>
            <Text className="card-preview__field-hint">
              {player?.posterPhotoUrl ? '点击更换卡片右上角的照片' : '上传后展示在卡片右上角'}
            </Text>
          </View>
          {player?.posterPhotoUrl
            ? <Image className="card-preview__photo-thumb" src={resolveFileUrl(player.posterPhotoUrl)} mode="aspectFill" onClick={handleUploadPhoto} />
            : <Button size="small" loading={updatingPhoto} disabled={updatingPhoto} onClick={handleUploadPhoto}>上传</Button>}
          {player?.posterPhotoUrl && (
            <Button size="small" fill="outline" loading={updatingPhoto} disabled={updatingPhoto} onClick={handleRemovePhoto}>删除照片</Button>
          )}
        </View>
      )}
      {!readonly && drawn && (
        <View className="card-preview__fields">
          <View className="card-preview__fields-title">展示信息</View>
          {(subject?.kind === 'team' ? TEAM_FIELD_ITEMS : FIELD_ITEMS).map((item) => (
            <View className="card-preview__field" key={item.key}>
              <View className="card-preview__field-copy">
                <Text className="card-preview__field-label">{item.label}</Text>
                <Text className="card-preview__field-hint">{item.hint}</Text>
              </View>
              <Switch checked={fields[item.key] ?? false} disabled={updatingPhoto} onChange={(value) => handleFieldChange(item.key, value)} />
            </View>
          ))}
        </View>
      )}
    </View>
  )
}
