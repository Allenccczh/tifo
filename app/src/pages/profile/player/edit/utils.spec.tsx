import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import React, { act, useRef } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { PlayerProfile } from '@/types'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const mocks = vi.hoisted(() => ({
  show: { current: undefined as (() => void) | undefined },
  getMyPlayer: vi.fn(), patchMyPlayer: vi.fn(), chooseImage: vi.fn(), uploadFile: vi.fn(),
  storage: new Map<string, unknown>(),
}))
vi.mock('@tarojs/taro', () => ({
  default: { chooseImage: mocks.chooseImage, showToast: vi.fn(),
    getStorageSync: (key: string) => mocks.storage.get(key),
    setStorageSync: (key: string, value: unknown) => mocks.storage.set(key, value),
  },
  useDidShow: (callback: () => void) => { mocks.show.current = callback },
}))
vi.mock('@/services/player.service', () => ({ getMyPlayer: mocks.getMyPlayer, patchMyPlayer: mocks.patchMyPlayer }))
vi.mock('@/services/dict.service', () => ({ getPositions: async () => [], getTacticalRoles: async () => [] }))
vi.mock('@/services/file.service', () => ({ uploadFile: mocks.uploadFile }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: (url: string) => url }))
vi.mock('@/components/upload-hint/upload-hint', () => ({ default: () => null }))
vi.mock('@nutui/nutui-react-taro', () => ({
  Button: ({ onClick, children }: { onClick: () => void; children: React.ReactNode }) => React.createElement('button', { type: 'button', onClick }, children),
  Loading: () => React.createElement('span', null, 'uploading'),
}))

describe('player edit session', async () => {
  const { useEditSection } = await import('./utils')
  const { default: ImageUploader } = await import('@/components/image-uploader/image-uploader')
  let root: Root
  let container: HTMLDivElement
  const profile = { userId: 7, realName: '测试球员', proHighlights: ['已保存的高光'], availabilityTypes: [] } as unknown as PlayerProfile
  let editor: ReturnType<typeof useEditSection>

  function EditForm() {
    editor = useEditSection()
    const { form, loading, set, save, toggleChip } = editor
    const text = useRef<HTMLTextAreaElement>(null)
    if (loading) return React.createElement('div', null, 'loading')
    return React.createElement('div', null,
      React.createElement('textarea', { ref: text, defaultValue: form.proHighlights?.[0] }),
      React.createElement('button', { onClick: () => toggleChip('availabilityTypes', '职业') }, '求职意向'),
      React.createElement(ImageUploader, { value: form.posterPhotoUrl ?? null, removable: true, onChange: (url: string) => set('posterPhotoUrl', url) }),
      React.createElement('button', { onClick: () => save({ proHighlights: [text.current!.value], posterPhotoUrl: form.posterPhotoUrl, availabilityTypes: form.availabilityTypes }) }, '保存'),
    )
  }

  beforeEach(async () => {
    mocks.show.current = undefined
    mocks.storage.clear()
    mocks.getMyPlayer.mockReset().mockResolvedValue(profile)
    mocks.patchMyPlayer.mockReset().mockImplementation(async (payload) => ({ ...profile, ...payload }))
    mocks.chooseImage.mockReset().mockImplementation(async () => {
      mocks.show.current?.()
      return { tempFilePaths: ['wxfile://photo.png'] }
    })
    mocks.uploadFile.mockReset().mockResolvedValue('/uploads/photo.png')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    await act(async () => { root.render(React.createElement(EditForm)) })
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function button(label: string) {
    return Array.from(container.querySelectorAll('button')).find((item) => item.textContent === label)!
  }

  it('records the completion hint only after a successful server save', async () => {
    mocks.patchMyPlayer.mockRejectedValueOnce(new Error('保存失败'))
    await act(async () => { await expect(editor.save({ height: 181 })).rejects.toThrow('保存失败') })
    expect(mocks.storage.has('tifo_player_details_saved_7')).toBe(false)
    await act(async () => { await editor.save({ height: 170 }) })
    expect(mocks.storage.get('tifo_player_details_saved_7')).toBe(true)
  })

  it.each(['success', 'cancel', 'failure'])('keeps unsaved text and choices when image selection returns: %s', async (outcome) => {
    expect(mocks.getMyPlayer).toHaveBeenCalledOnce()
    const text = '新填写的职业高光\n' + '完整保留'.repeat(50)
    container.querySelector('textarea')!.value = text
    act(() => button('求职意向').click())
    if (outcome === 'cancel') mocks.chooseImage.mockImplementation(async () => { mocks.show.current?.(); throw new Error('cancel') })
    if (outcome === 'failure') mocks.uploadFile.mockRejectedValue(new Error('upload failed'))
    await act(async () => button('选择图片').click())
    expect(container.querySelector('textarea')?.value).toBe(text)
    expect(mocks.getMyPlayer).toHaveBeenCalledOnce()
    await act(async () => button('保存').click())
    expect(mocks.patchMyPlayer).toHaveBeenLastCalledWith({ proHighlights: [text], availabilityTypes: ['职业'], posterPhotoUrl: outcome === 'success' ? '/uploads/photo.png' : undefined })
  })

  it('keeps the text when an uploaded poster is replaced and deleted', async () => {
    container.querySelector('textarea')!.value = '尚未保存的高光'
    await act(async () => button('选择图片').click())
    mocks.uploadFile.mockResolvedValue('/uploads/replacement.png')
    await act(async () => container.querySelector('img')!.click())
    await act(async () => button('删除照片').click())
    expect(container.querySelector('textarea')?.value).toBe('尚未保存的高光')
    await act(async () => button('保存').click())
    expect(mocks.patchMyPlayer).toHaveBeenLastCalledWith(expect.objectContaining({ proHighlights: ['尚未保存的高光'], posterPhotoUrl: '' }))
  })
})

describe('unified player submission', async () => {
  const { playerFormValues, preparePlayerSubmission, mapProfileToForm, pickerDate } = await import('./utils')
  const profile = {
    realName: '测试球员', birthDate: '2000-01-02', nationality: '中国', gender: 1,
    height: 180, weight: 75, preferredFoot: '右脚', hukouProvince: '北京', hukouCity: '北京',
    matchTypes: ['11人制'], positions: [{ positionId: 1 }], tacticalRoles: [{ tacticalRoleId: 2 }],
    careerStatus: '前职业', lastContractEnd: '2025-06-30', careers: [{ category: 'professional', teamName: '测试球队', startDate: '2020-01' }],
    proLeagues: ['中甲'], proHighlights: ['第一行\n第二行'], amateurHighlights: ['业余成绩'], campusHighlights: ['校园成绩'],
    availabilityTypes: ['全职'], socialQrUrl: '/qr.png', posterPhotoUrl: '/poster.png', residenceLocation: '北京市海淀区',
    educationStatus: '大学及以上', educationDetail: '学校 / 专业', socialInsurance: '有', playedLastYear: false,
    idNumber: 'private-id',
  } as unknown as PlayerProfile

  it('combines every section without including identity or audit fields', () => {
    const form = mapProfileToForm(profile)
    const result = preparePlayerSubmission(form, playerFormValues(form))
    expect(result.error).toBeUndefined()
    expect(result.payload).toMatchObject({ realName: '测试球员', birthDate: '2000-01-02', positionIds: [1], tacticalRoleIds: [2], lastContractEnd: '2025-06-30', playedLastYear: false, proHighlights: ['第一行\n第二行'], proLeagues: ['中甲'], residenceLocation: '北京市海淀区', posterPhotoUrl: '/poster.png', educationDetail: '学校 / 专业', careers: [{ teamName: '测试球队', startDate: '2020-01-01' }] })
    expect(result.payload).not.toHaveProperty('idNumber')
    expect(result.payload).not.toHaveProperty('auditStatus')
    expect(result.payload).not.toHaveProperty('isVerified')
  })

  it('preserves calendar dates, clears text/arrays and omits an unselected contract date', () => {
    const form = mapProfileToForm({ ...profile, lastContractEnd: undefined, identityVerifiedAt: '2026-01-01' })
    form.proHighlights = []
    const values = { ...playerFormValues(form), birthDate: pickerDate(null, ['2001', '02', '03']), lastContractEnd: undefined, proLeagues: '', proHighlights: [] }
    const { payload } = preparePlayerSubmission(form, values)
    expect(payload).toMatchObject({ birthDate: '2001-02-03', lastContractEnd: undefined, proLeagues: [], proHighlights: [] })
    expect(JSON.parse(JSON.stringify(payload))).not.toHaveProperty('lastContractEnd')
    expect(payload).not.toHaveProperty('realName')
  })

  it.each([
    { changes: { matchTypes: [] }, section: 'position' },
    { changes: { positionIds: [] }, section: 'position' },
    { changes: { careers: [{ category: 'professional', teamName: '' }] }, section: 'career' },
    { changes: { hukouProvince: '' }, section: 'location' },
  ])('locates missing or invalid data in $section', ({ changes, section }) => {
    const form = { ...mapProfileToForm(profile), ...changes }
    const result = preparePlayerSubmission(form, playerFormValues(form))
    expect(result.error?.section).toBe(section)
    expect(result.payload).toBeUndefined()
  })
})


describe('structured residence submission', () => {
  it('keeps province and city while deriving submission text from the current editor state', async () => {
    const { playerFormValues, preparePlayerSubmission } = await import('./utils')
    const form = { realName: '测试', matchTypes: ['11人制'], positionIds: [1], hukouProvince: '广东省', residenceProvince: '浙江省', residenceCity: '杭州市', residenceLocation: '浙江省 杭州市', careers: [] };
    const result = preparePlayerSubmission(form, playerFormValues(form));
    expect(result.payload).toMatchObject({ residenceProvince: '浙江省', residenceCity: '杭州市', residenceLocation: '浙江省 杭州市' });
  });
});
