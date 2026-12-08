import { useEffect, useRef, useState } from 'react'
import { Canvas, Image, Text, View } from '@tarojs/components'
import Taro, { useDidShow, useLoad } from '@tarojs/taro'
import { Button, Checkbox, Cell, CellGroup } from '@nutui/nutui-react-taro'
import TifoEmpty from '@/components/tifo-empty/tifo-empty'
import { getCardTemplates } from '@/services/card.service'
import { getMyPlayer } from '@/services/player.service'
import { getMyTeam } from '@/services/team.service'
import { drawStatusCard, getCardImagePath } from '@/utils/canvas'
import { useGuestGuard } from '@/utils/guestGuard'
import { readStatusCardFields, readTeamStatusCardFields } from '../preview/field-storage'
import { authStore } from '@/stores/auth'
import { getAuthSessionEpoch } from '@/stores/auth-session'
import { UserType } from '@/types'
import type { CardTemplate, StatusCardSubject } from '@/types'
import './select.scss'

const CANVAS_ID = 'templatePoster'
const POSTER_SCALE = 0.2

type Selection = {
  templates: CardTemplate[]
  subject: StatusCardSubject | null
}

function TemplateThumbnail({ template, className = '' }: { template: CardTemplate; className?: string }) {
  const classes = `card-select__thumb ${className}`
  if (template.previewUrl) return <Image className={classes} src={template.previewUrl} mode="aspectFill" />
  return (
    <View className={classes} style={{ background: template.configJson.bgColor || 'var(--tifo-color-surface-warm-strong)' }}>
      <View className="card-select__accent" style={{ background: template.configJson.accentColor || 'var(--tifo-color-sky-mist-strong)' }} />
    </View>
  )
}

export default function CardSelectPage() {
  const [sendMode, setSendMode] = useState(false)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const sent = useRef(false)
  const ownerEpoch = useRef(getAuthSessionEpoch())
  useLoad((options) => setSendMode(options.mode === 'send'))
  const [selection, setSelection] = useState<Selection | null>(null)
  const [posters, setPosters] = useState<Record<number, string>>({})
  const [emptyText, setEmptyText] = useState('')
  const loadId = useRef(0)
  const renderQueue = useRef<Promise<void>>(Promise.resolve())
  const { checkGuest } = useGuestGuard()

  useDidShow(() => {
    const currentLoad = ++loadId.current
    setSelectedId(null)
    setSelection(null)
    setPosters({})
    void (async () => {
      if (await checkGuest()) return
      const userType = authStore.getState().userType
      const isTeam = userType === UserType.Team
      setEmptyText('')
      try {
        const [templates, subject] = await Promise.all([
          getCardTemplates(),
          isTeam
            ? getMyTeam().then((profile): StatusCardSubject => ({ kind: 'team', profile, fields: readTeamStatusCardFields() })).catch(() => null)
            : getMyPlayer().then((profile): StatusCardSubject | null => profile ? { kind: 'player', profile, fields: readStatusCardFields() } : null).catch(() => null),
        ])
        if (currentLoad !== loadId.current || authStore.getState().userType !== userType) return
        if (isTeam && !subject) {
          setEmptyText('请先完善球队档案')
          return
        }
        setSelection({ templates, subject })
      } catch {
        if (currentLoad === loadId.current) setEmptyText('模板加载失败，请稍后重试')
      }
    })()
  })

  useEffect(() => {
    if (!selection?.subject) return
    const { templates, subject } = selection
    let cancelled = false
    const render = async () => {
      for (const template of templates) {
        if (cancelled) break
        try {
          await drawStatusCard(CANVAS_ID, subject, template.configJson, POSTER_SCALE)
          if (cancelled) break
          const imagePath = await getCardImagePath(CANVAS_ID)
          if (!cancelled) setPosters((current) => ({ ...current, [template.id]: imagePath }))
        } catch {
          // Keep the existing thumbnail when a poster cannot be rendered.
        }
      }
    }
    renderQueue.current = renderQueue.current.then(render, render)
    return () => { cancelled = true }
  }, [selection])

  if (emptyText) return <TifoEmpty description={emptyText} />
  if (!selection?.templates.length) return <TifoEmpty description="暂无模板" />

  return (
    <View className="card-select page-container">
      <Canvas id={CANVAS_ID} type="2d" className="card-select__canvas" />
      <CellGroup>
        {selection.templates.map((template) => (
          <Cell
            key={template.id}
            align="center"
            title={
              <View className="card-select__title">
                {sendMode && <Checkbox checked={selectedId === template.id} onChange={() => setSelectedId(template.id)} />}
                <TemplateThumbnail template={template} />
                <Text>{template.name}</Text>
              </View>
            }
            extra={
              <View className="card-select__poster-slot">
                {posters[template.id]
                  ? <Image className="card-select__poster" src={posters[template.id]} mode="aspectFit" />
                  : <TemplateThumbnail template={template} className="card-select__thumb--fallback" />}
              </View>
            }
            onClick={() => sendMode ? setSelectedId(template.id) : Taro.navigateTo({ url: `/pages/common/card/preview/preview?templateId=${template.id}` })}
          />
        ))}
      </CellGroup>
      {sendMode && <Button block type="primary" disabled={!selectedId || !selection.subject} onClick={() => {
        if (sent.current || !selectedId || !selection.subject) return
        if (ownerEpoch.current !== getAuthSessionEpoch()) {
          Taro.showToast({ title: '身份已切换，请重新选择状态图', icon: 'none' })
          return
        }
        const channel = Taro.getCurrentInstance().page?.getOpenerEventChannel?.()
        if (!channel) return
        sent.current = true
        channel.emit('statusCardSelected', { templateId: selectedId })
        void Taro.navigateBack()
      }}>发送所选状态图</Button>}
    </View>
  )
}
