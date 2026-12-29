import { act, useEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import Taro from '@tarojs/taro'
import { createJob, updateJob } from '@/services/job.service'
import JobForm from './job-form'
const flags = vi.hoisted(() => ({ edit: false }))
vi.mock('@tarojs/taro', () => ({
  default: {
    pageScrollTo: vi.fn(),
    getDeviceInfo: () => ({ platform: 'devtools' }),
    showModal: async () => ({ confirm: true }),
    request: vi.fn(),
    setNavigationBarTitle: vi.fn(),
    enableAlertBeforeUnload: vi.fn(),
    disableAlertBeforeUnload: vi.fn(),
    redirectTo: vi.fn(),
    showToast: vi.fn(),
    navigateBack: vi.fn(),
  },
  useLoad: (fn: any) =>
    useEffect(() => {
      void fn(flags.edit ? { id: '53' } : {})
    }, []),
}))
vi.mock('@tarojs/components', () => ({
  View: 'div',
  ScrollView: 'div',
  Text: 'span',
  Image: 'img',
  Input: ({ value, onInput, placeholder }: any) => (
    <input
      value={value}
      placeholder={placeholder}
      onChange={(e) => onInput({ detail: { value: e.target.value } })}
    />
  ),
  Textarea: ({ value, onInput, placeholder }: any) => (
    <textarea
      placeholder={placeholder}
      value={value}
      onChange={(e) => onInput({ detail: { value: e.target.value } })}
    />
  ),
  Picker: ({ mode, children, onChange }: any) => (
    <button data-mode={mode} onClick={() => onChange({ detail: { value: ['浙江省', '杭州市', '西湖区'] } })}>
      {children}
    </button>
  ),
}))
vi.mock('@nutui/nutui-react-taro', () => ({
  Cell: ({ extra, onClick }: any) => <div onClick={onClick}>{extra}</div>,
  Popup: ({ visible, children }: any) => (visible ? children : null),
  Radio: ({ children, onChange }: any) => <span onClick={onChange}>{children}</span>,
  Button: ({ children, onClick }: any) => <span onClick={onClick}>{children}</span>,
}))
vi.mock('@/utils/guestGuard', () => ({ useGuestGuard: () => ({ checkGuest: async () => false }) }))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => false }))
vi.mock('@/utils/teamContext', () => ({ getActiveTeamId: () => 1, setActiveTeamId: vi.fn() }))
vi.mock('@/services/agent.service', () => ({ getMyAgent: vi.fn() }))
vi.mock('@/services/team-member.service', () => ({
  getMyTeamIdentities: async () => ({
    items: [{ teamId: 1, canManage: true, team: { teamName: '杭州青岚' } }],
  }),
}))
vi.mock('@/services/dict.service', () => ({ getPositions: async () => [{ id: 1, name: '中锋' }] }))
vi.mock('@/utils/request', () => ({ resolveFileUrl: () => '' }))
vi.mock('@/services/job.service', () => ({
  createJob: vi.fn(async () => ({ id: 101 })),
  updateJob: vi.fn(async () => ({ id: 53 })),
  getMyJobById: async () => ({
    id: 53,
    teamId: 1,
    title: '编辑测试',
    locationProvince: '浙江省',
    locationCity: '杭州市',
    positions: [],
    headcount: 0,
    recruitment: { kind: '定向招募', several: true, anyPosition: true, methods: ['平台内联系'] },
  }),
}))
async function mount(edit = false) {
  flags.edit = edit
  const box = document.createElement('div')
  const root = createRoot(box)
  await act(async () => {
    root.render(<JobForm />)
  })
  const click = async (label: string) => {
    const item = Array.from(box.querySelectorAll<HTMLElement>('span,div')).find(
      (n) => n.textContent === label && n.childElementCount === 0,
    )
    expect(item, label).toBeTruthy()
    await act(async () => {
      item!.click()
    })
  }
  return { box, click, root }
}
it('five basic fields, automatic expansion, preview, return and local creation', async () => {
  const { box, click, root } = await mount()
  expect(box.querySelectorAll('.rf-box')).toHaveLength(6)
  expect(box.textContent).not.toContain('免费试训')
  await click('公开试训')
  await click('免费试训')
  await click('试训安排')
  await click('中锋')
  await click('位置不限')
  await click('若干人')
  await act(async () => {
    const title = box.querySelector('input')!
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(title, '周末招募')
    title.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click('请选择')
  await click('浙江省')
  await click('杭州市')
  await click('取消')
  await click('请选择')
  await click('广东省')
  await click('全省')
  await click('确定')
  expect(Taro.enableAlertBeforeUnload).toHaveBeenCalled()
  await click('预览招募')
  expect(box.textContent).toContain('周末招募')
  expect(box.textContent).toContain('免费试训')
  expect(box.textContent).not.toContain('食宿安排')
  expect(box.textContent).toContain('广东省（全省）')
  expect(createJob).not.toHaveBeenCalled()
  await click('返回编辑')
  await click('预览招募')
  await click('确认发布')
  expect(createJob).toHaveBeenCalledWith(
    expect.objectContaining({
      positions: [],
      locationProvince: '广东省',
      locationCity: '',
      headcount: 0,
      title: '周末招募',
      recruitment: expect.objectContaining({ anyPosition: true, fee: '免费试训' }),
    }),
  )
  await act(async () => root.unmount())
})
it('loads an owned job and preserves the publisher on editing', async () => {
  const { click, box, root } = await mount(true)
  await click('中锋')
  await click('预览招募')
  expect(box.textContent).toContain('编辑测试')
  await click('保存修改')
  expect(updateJob).toHaveBeenCalledWith(53, expect.objectContaining({ positions: [1] }))
  expect(vi.mocked(updateJob).mock.calls[0][1]).not.toHaveProperty('teamId')
  await act(async () => root.unmount())
})

it('只填空项、逐项核对冲突，解析失败保留手填内容', async () => {
  const { box, click, root } = await mount(true)
  expect(box.textContent).not.toContain('定向招募')
  expect(box.textContent).toContain('球员招募')
  await click('粘贴文字')
  const type = async (value: string) =>
    act(async () => {
      const el = box.querySelector('textarea')!
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, value)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
  await type('公开试训公告\n薪资待遇：面议')
  await click('识别并填入')
  expect(box.textContent).toContain('已为您填写 1 项招募信息')
  expect(box.querySelector('input')!.value).toBe('编辑测试')
  await click('保留原值')
  await click('采用识别值')
  expect(box.textContent).toContain('免费试训')
  await click('核对原文 / 重新识别　›')
  await type('无有效字段')
  await click('识别并填入')
  expect(box.textContent).toContain('未提取')
  expect(box.querySelector('input')!.value).toBe('编辑测试')
  await act(async () => root.unmount())
})

it('本机模型失败后能降级，重试成功展示用量，保留手填值且不提交', async () => {
  vi.stubEnv('TARO_APP_RECRUIT_READER', 'desktop')
  const before = vi.mocked(createJob).mock.calls.length
  const { box, click, root } = await mount()
  try {
    await click('开发调试')
    await click('粘贴文字')
    const raw = '公开试训公告'
    await act(async () => {
      const el = box.querySelector('textarea')!
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, raw)
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    vi.stubGlobal('wx', {
      request(options: { success: (response: unknown) => void }) {
        void Taro.request({ url: 'fixture' }).then(options.success)
        return { abort: vi.fn() }
      },
    })
    vi.mocked(Taro.request).mockResolvedValueOnce({ statusCode: 200, data: { error: '未配置' } } as any)
    await click('识别并填入')
    await click('改用普通识别')
    expect(box.textContent).toContain('普通识别 ·')
    await click('OCR ＋ 大模型')
    await act(async () => {
      const el = box.querySelector('textarea')!
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(el, raw + '\n位置不限')
      el.dispatchEvent(new Event('input', { bubbles: true }))
    })
    vi.mocked(Taro.request).mockResolvedValueOnce({
      statusCode: 200,
      data: {
        model: 'fixture',
        tokens: 39,
        cost: 0.02,
        items: [
          { key: 'title', value: raw, quote: raw, uncertain: false },
          { key: 'positions', value: ['位置不限'], quote: '位置不限', uncertain: true },
        ],
      },
    } as any)
    await click('识别并填入')
    expect(box.textContent).toContain('fixture · Token 39')
    await click('查看原文依据（2）')
    expect(box.textContent).toContain('招募标题依据')
    expect(box.textContent).toContain('场上位置：空 → 位置不限')
    await click('采用识别值')
    expect(box.textContent).not.toContain('场上位置：空 → 位置不限')
    await click('预览招募')
    expect(box.textContent).not.toContain('请选择场上位置或位置不限')
    expect(createJob).toHaveBeenCalledTimes(before)
  } finally {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    await act(async () => root.unmount())
  }
})
it('完整公告自动预览且不提交', async () => {
  const before = vi.mocked(createJob).mock.calls.length
  const { box, click, root } = await mount()
  await click('粘贴文字')
  await act(async () => {
    const el = box.querySelector('textarea')!
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(
      el,
      '春季公开试训公告\n招募人数：2人\n场上位置：中锋\n所在地区：全国',
    )
    el.dispatchEvent(new Event('input', { bubbles: true }))
  })
  await click('识别并填入')
  expect(box.textContent).toContain('返回编辑')
  expect(createJob).toHaveBeenCalledTimes(before)
  await act(async () => root.unmount())
})
it('手动预览列出五项并定位', async () => {
  const { box, click, root } = await mount()
  await click('预览招募')
  expect(box.querySelectorAll('.smart-invalid')).toHaveLength(5)
  await click('立即补充')
  expect(Taro.pageScrollTo).toHaveBeenCalledWith(expect.objectContaining({ selector: '#field-title' }))
  await act(async () => root.unmount())
})
it('定位时展开试训栏目', async () => {
  const { box, click, root } = await mount()
  await click('公开试训')
  await click('指定日期范围')
  await click('试训安排')
  await click('预览招募')
  await click('试训开始 ›')
  expect(box.querySelector('#field-start.smart-invalid')).toBeTruthy()
  await act(async () => root.unmount())
})
