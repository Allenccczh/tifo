import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import Taro from '@tarojs/taro'
import ContactPage from './index'

vi.mock('@tarojs/taro', () => ({ default: { setClipboardData: vi.fn(), showToast: vi.fn() } }))
vi.mock('@tarojs/components', () => ({ View: 'div', Image: 'img', Text: 'span', Button: 'button' }))

it('五个复制值、三个二维码、放大关闭和复制失败回退', async () => {
  const host = document.createElement('div')
  const root = createRoot(host)
  await act(async () => root.render(<ContactPage />))
  const click = async (el: HTMLElement) => act(async () => el.click())
  const buttons = Array.from(host.querySelectorAll('button'))
  expect(Taro.setClipboardData).not.toHaveBeenCalled()
  for (const button of buttons.filter(b => b.textContent?.startsWith('复制'))) await click(button)
  expect(vi.mocked(Taro.setClipboardData).mock.calls.map(([o]) => o.data)).toEqual([
    'ZHAOTFINDTEAM', '找踢 Find Team', '找踢 Find Team服务', '7773117951', '92014673301',
  ])
  expect(Taro.showToast).toHaveBeenCalledTimes(5)
  for (const [i, button] of buttons.filter(b => b.textContent?.includes('二维码')).entries()) {
    await click(button)
    const image = host.querySelector<HTMLImageElement>('.ft-contact__code')!
    expect(image.getAttribute('src')).toBe('/pages/common/contact/assets/' + ['assistant','subscription','service'][i] + '.webp')
    await click(image)
    expect(host.querySelector('.ft-contact__zoom')).toBeTruthy()
    await click(host.querySelector<HTMLButtonElement>('.ft-contact__dialog button')!)
    expect(host.querySelector('.ft-contact__code')).toBeNull()
  }
  vi.mocked(Taro.setClipboardData).mockRejectedValueOnce(new Error())
  await click(buttons[1])
  expect(host.querySelector('.ft-contact__dialog')?.textContent).toContain('ZHAOTFINDTEAM')
  await act(async () => root.unmount())
})
