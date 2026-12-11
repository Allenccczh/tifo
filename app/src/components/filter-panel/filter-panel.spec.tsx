import { act, useState, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { FilterSection } from '@/pages/home/home-filtering'
import type { PlayerRegionFilter as Region } from '@/types/player'

vi.mock('@nutui/nutui-react-taro', () => ({
  Popup: ({ visible, children }: { visible: boolean; children: ReactNode }) => visible ? <div>{children}</div> : null,
  Button: ({ children, onClick }: { children: ReactNode; onClick: () => void }) => <button onClick={onClick}>{children}</button>,
  Checkbox: ({ label, checked, disabled, onChange }: { label: string; checked: boolean; disabled?: boolean; onChange: (value: boolean) => void }) => <button aria-pressed={checked} disabled={disabled} onClick={() => onChange(!checked)}>{label}</button>,
  Radio: ({ children, checked, onChange }: { children: ReactNode; checked: boolean; onChange: () => void }) => <button aria-pressed={checked} onClick={onChange}>{children}</button>,
}))
import FilterPanel from './filter-panel'
import PlayerRegionFilter from '../player-region-filter/player-region-filter'

const sections: FilterSection[] = [{ key: 'positionIds', label: '场上位置', mode: 'multiple', options: [{ label: '中锋', value: 1 }] }]
const value = { positionIds: [] }

describe('FilterPanel region drafts', () => {
  let container: HTMLDivElement
  let root: Root
  const onChange = vi.fn()
  const onClose = vi.fn()
  const onReset = vi.fn()
  const render = (visible = true, type: 'player' | 'team' | 'job' = 'player') =>
    act(() => root.render(<FilterPanel type={type} visible={visible} value={value} sections={sections} onClose={onClose} onChange={onChange} onReset={onReset} />))
  function click(selector: string, text: string) {
    const item = Array.from(container.querySelectorAll<HTMLElement>(selector)).find(element => element.textContent === text)
    expect(item, selector + ': ' + text).toBeTruthy()
    act(() => item!.click())
  }
  const nav = (label: string) => click('.filter-panel__nav-item > span:first-child', label)
  const province = (label: string) => click('.player-region-filter__province', label)
  const badge = () => container.querySelector('.filter-panel__nav-item--active .filter-panel__count')?.textContent
  beforeEach(() => {
    container = document.createElement('div'); document.body.appendChild(container); root = createRoot(container)
  })
  afterEach(() => { act(() => root.unmount()); container.remove() })

  it('counts cities and provinces on the left, merges whole provinces, and applies all conditions once', () => {
    render()
    click('.filter-panel__option', '中锋')
    nav('户籍地'); province('广东省'); click('button', '广州市'); click('button', '深圳市')
    expect(badge()).toBe('2')
    click('button', '全省')
    expect(badge()).toBe('1')
    expect(Array.from(container.querySelectorAll<HTMLButtonElement>('button')).find(item => item.textContent === '深圳市')?.disabled).toBe(true)
    province('浙江省'); click('button', '杭州市'); province('江苏省'); click('button', '南京市')
    expect(badge()).toBe('3')
    expect(onChange).not.toHaveBeenCalled()
    click('button', '确定')
    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith({ positionIds: [1], hukouRegions: [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }, { province: '江苏省', city: '南京市' }] })
    expect(onClose).toHaveBeenCalledOnce()
  })

  it('preserves both region groups when switching and applies them with other filters', () => {
    render(); click('.filter-panel__option', '中锋'); nav('户籍地'); province('广东省'); click('button', '全省')
    nav('常住地')
    expect(badge()).toBeUndefined()
    province('上海市'); click('button', '全市')
    expect(badge()).toBe('1')
    nav('户籍地')
    expect(badge()).toBe('1')
    expect(container.querySelector('button[aria-pressed="true"]')?.textContent).toBe('全省')
    nav('常住地')
    expect(badge()).toBe('1')
    expect(container.querySelectorAll('.filter-panel__nav-item--active')).toHaveLength(1)
    click('button', '确定')
    expect(onChange).toHaveBeenCalledWith({ positionIds: [1], hukouRegions: [{ province: '广东省' }], residenceRegions: [{ province: '上海市' }] })
  })

  it('clears only the selected region group to nationwide', () => {
    render(); nav('户籍地'); province('广东省'); click('button', '全省')
    nav('常住地'); province('上海市'); click('button', '全市')
    nav('户籍地'); province('全国')
    expect(badge()).toBeUndefined()
    nav('常住地')
    expect(badge()).toBe('1')
    click('button', '确定')
    expect(onChange).toHaveBeenCalledWith({ positionIds: [], hukouRegions: [], residenceRegions: [{ province: '上海市' }] })
  })

  it('clears to nationwide without a zero badge and discards unconfirmed changes on reopening', () => {
    render(); nav('户籍地'); province('广东省'); click('button', '全省'); province('全国'); click('button', '全国')
    expect(badge()).toBeUndefined()
    province('浙江省'); click('button', '杭州市')
    render(false); render(); nav('户籍地')
    expect(badge()).toBeUndefined()
    expect(onChange).not.toHaveBeenCalled()
    click('button', '清除')
    expect(onReset).toHaveBeenCalledOnce()
  })

  it.each(['team', 'job'] as const)('%s applies multiple locations with other filters only on confirmation', (type) => {
    render(true, type)
    nav('区域'); province('广东省'); click('button', '深圳市')
    province('上海市'); click('button', '全市')
    expect(badge()).toBe('2')
    expect(onChange).not.toHaveBeenCalled()
    render(false, type); render(true, type); nav('区域')
    expect(badge()).toBeUndefined()
    province('广东省'); click('button', '全省')
    province('浙江省'); click('button', '杭州市')
    nav('场上位置'); click('.filter-panel__option', '中锋')
    click('button', '确定')
    expect(onChange).toHaveBeenCalledOnce()
    expect(onChange).toHaveBeenCalledWith({
      positionIds: [1], regions: [{ province: '广东省' }, { province: '浙江省', city: '杭州市' }],
    })
  })

  it('keeps nationwide explicit and replaces the selected range in single mode', () => {
    function SingleRegion() {
      const [regions, setRegions] = useState<Region[]>([])
      return <PlayerRegionFilter single value={regions} onChange={setRegions} />
    }

    const selected = () => Array.from(container.querySelectorAll('button[aria-pressed="true"]'), item => item.textContent)
    act(() => root.render(<SingleRegion />))
    expect(selected()).toEqual([])
    province('广东省'); click('button', '广州市')
    expect(selected()).toEqual(['广州市'])
    click('button', '全省')
    expect(selected()).toEqual(['全省'])
    click('button', '深圳市')
    expect(selected()).toEqual(['深圳市'])
    province('全国')
    expect(selected()).toEqual(['全国'])
    province('上海市'); click('button', '全市')
    expect(selected()).toEqual(['全市'])
    province('广东省')
    expect(selected()).toEqual([])
  })
})
