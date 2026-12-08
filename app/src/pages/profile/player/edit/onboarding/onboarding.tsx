import { useEffect, useId, useRef, useState } from 'react'
import { ScrollView, View, Text } from '@tarojs/components'
import Taro, { useResize, useRouter } from '@tarojs/taro'
import { Button, Form, Tabs } from '@nutui/nutui-react-taro'
import BrandLoading from '@/components/brand-loading/brand-loading'
import AuditRejectionNotice from '@/components/audit-rejection-notice/audit-rejection-notice'
import { submitPlayerForReview } from '@/services/player.service'
import { getErrorMessage } from '@/utils/error'
import EditBasicSection from '../basic/basic-content'
import EditPositionSection from '../position/position-content'
import EditCareerSection from '../career/career-content'
import EditHighlightsSection from '../highlights/highlights-content'
import EditLocationSection from '../location/location-content'
import { PLAYER_EDIT_SECTIONS, playerFormValues, preparePlayerSubmission, useEditSection } from '../utils'
import type { PlayerEditSectionKey } from '../utils'
import './onboarding.scss'

const CONTENT = { basic: EditBasicSection, position: EditPositionSection, career: EditCareerSection, highlights: EditHighlightsSection, location: EditLocationSection }

export default function PlayerOnboardingPage() {
  const router = useRouter()
  const editor = useEditSection()
  const editorId = `player-editor-${useId().replace(/:/g, '')}`
  const initial = PLAYER_EDIT_SECTIONS.find(({ key }) => key === router.params?.tab || (!router.params?.tab && router.path?.includes(`/edit/${key}/`)))?.key ?? 'basic'
  const [active, setActive] = useState<PlayerEditSectionKey>(initial)
  const [target, setTarget] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const formRef = useRef<any>(null)
  const submittingRef = useRef(false)
  const navigation = useRef(0)
  const programmatic = useRef(false)
  const scroll = useRef({ top: 0, height: 0 })
  const measureTimer = useRef<ReturnType<typeof setTimeout>>()
  const idleTimer = useRef<ReturnType<typeof setTimeout>>()

  const measure = (settled = false) => {
    Taro.createSelectorQuery()
      .select(`#${editorId}-body`).boundingClientRect()
      .selectAll(`#${editorId} .onboarding__section`).boundingClientRect()
      .exec(([body, sections]) => {
        if (!body?.height || !sections?.length || (programmatic.current && !settled)) return
        let index = 0
        sections.forEach((section: { top: number }, i: number) => {
          if (section.top <= body.top + 16) index = i
        })
        if (scroll.current.height > body.height && scroll.current.top + body.height >= scroll.current.height - 4) index = PLAYER_EDIT_SECTIONS.length - 1
        setActive(PLAYER_EDIT_SECTIONS[index].key)
      })
  }

  const scrollTo = (key: PlayerEditSectionKey) => {
    const request = ++navigation.current
    programmatic.current = true
    setActive(key)
    setTarget('')
    Taro.nextTick(() => {
      if (request === navigation.current) setTarget(`${editorId}-${key}`)
    })
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => { programmatic.current = false; measure(true) }, 600)
  }

  const onScroll = (event: { detail: { scrollTop: number; scrollHeight: number } }) => {
    scroll.current = { top: event.detail.scrollTop, height: event.detail.scrollHeight }
    if (!measureTimer.current) {
      measureTimer.current = setTimeout(() => { measureTimer.current = undefined; measure() }, 100)
    }
    clearTimeout(idleTimer.current)
    idleTimer.current = setTimeout(() => { programmatic.current = false; measure(true) }, 150)
  }

  useEffect(() => {
    if (!editor.loading && !editor.error) Taro.nextTick(() => scrollTo(initial))
  }, [editor.loading, editor.error])

  useEffect(() => () => {
    navigation.current += 1
    clearTimeout(measureTimer.current)
    clearTimeout(idleTimer.current)
  }, [])

  useResize(() => { if (!editor.loading && !editor.error) measure(true) })

  const handleFinish = async (values: ReturnType<typeof playerFormValues>) => {
    if (submittingRef.current) return
    const result = preparePlayerSubmission(editor.form, values)
    if (result.error) {
      scrollTo(result.error.section)
      Taro.showToast({ title: result.error.message, icon: 'none' })
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    let saved = false
    Taro.showLoading({ title: '正在提交...', mask: true })
    let failure = ''
    try {
      await editor.save(result.payload)
      saved = true
      await submitPlayerForReview()
    } catch (error) {
      failure = saved ? `资料已保存，提交审核失败：${getErrorMessage(error, '请重试')}` : getErrorMessage(error, '保存失败，请重试')
    } finally {
      Taro.hideLoading()
    }
    if (failure) {
      submittingRef.current = false
      setSubmitting(false)
      Taro.showToast({ title: failure, icon: 'none' })
    } else {
      Taro.redirectTo({ url: '/pages/profile/player/result/result' })
    }
  }

  if (editor.loading) return <BrandLoading title="正在加载球员资料" description="基础、位置、经历、高光和教育地区将一起载入。" />
  if (editor.error) return (
    <View className="onboarding__error">
      <Text>{editor.error}</Text>
      <Button type="primary" onClick={editor.reload}>重试</Button>
    </View>
  )

  return (
    <View id={editorId} className="onboarding">
      <AuditRejectionNotice auditStatus={editor.auditStatus} rejectReason={editor.rejectReason} />
      <View className="onboarding__tabs">
        <Tabs value={active} onClick={(value) => scrollTo(value as PlayerEditSectionKey)}>
          {PLAYER_EDIT_SECTIONS.map(({ key, title }) => <Tabs.TabPane key={key} title={title} value={key} />)}
        </Tabs>
      </View>
      <View className="onboarding__body">
        <ScrollView id={`${editorId}-body`} className="onboarding__scroll" scrollY scrollIntoView={target} scrollIntoViewAlignment="start" scrollWithAnimation onScroll={onScroll}>
          <View className="edit-page">
            <Form
              ref={formRef}
              labelPosition="left"
              divider
              initialValues={playerFormValues(editor.form)}
              onFinish={handleFinish}
              onFinishFailed={(_values, errors) => {
                scrollTo('basic')
                Taro.showToast({ title: errors?.[0]?.message || '请完善必填信息', icon: 'none' })
              }}
              footer={null}
            >
              {PLAYER_EDIT_SECTIONS.map(({ key }) => {
                const Section = CONTENT[key]
                return <View key={key} id={`${editorId}-${key}`} className="onboarding__section"><Section {...editor} /></View>
              })}
            </Form>
          </View>
        </ScrollView>
      </View>
      <View className="onboarding__footer">
        <Button type="primary" block loading={submitting} disabled={submitting} onClick={() => formRef.current?.submit()}>保存并提交审核</Button>
      </View>
    </View>
  )
}
