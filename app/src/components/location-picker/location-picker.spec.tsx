import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

let nativePickerProps: any
let cascaderProps: any

vi.mock('@tarojs/components', () => ({
  View: 'div',
  Picker: (props: any) => {
    nativePickerProps = props
    return <div>{props.children}</div>
  },
}))

vi.mock('@nutui/nutui-react-taro', () => ({
  Cascader: (props: any) => {
    cascaderProps = props
    return null
  },
}))

import LocationPicker from './location-picker'

describe('LocationPicker', () => {
  let container: HTMLDivElement
  let root: Root
  const render = (ui: ReactNode) => act(() => root.render(ui))

  beforeEach(() => {
    vi.stubEnv('TARO_ENV', 'weapp')
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
    nativePickerProps = undefined
    cascaderProps = undefined
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
    vi.unstubAllEnvs()
  })

  it('uses native data and returns an autonomous prefecture outside the local list', () => {
    const onConfirm = vi.fn()
    render(<LocationPicker province="云南省" city="怒江傈僳族自治州" onConfirm={onConfirm}><span>户籍地</span></LocationPicker>)
    expect(container.textContent).toBe('户籍地')
    expect(nativePickerProps).toMatchObject({ mode: 'region', level: 'city', value: ['云南省', '怒江傈僳族自治州'] })
    expect(nativePickerProps.range).toBeUndefined()
    expect(nativePickerProps.regionData).toBeUndefined()
    expect(cascaderProps).toBeUndefined()
    expect(onConfirm).not.toHaveBeenCalled()
    act(() => nativePickerProps.onChange({ detail: { value: ['云南省', '怒江傈僳族自治州'], code: ['530000', '533300'] } }))
    expect(onConfirm).toHaveBeenCalledWith('云南省', '怒江傈僳族自治州')
  })

  it('keeps the native municipality value without inventing a district', () => {
    const onConfirm = vi.fn()
    render(<LocationPicker province="北京市" city="朝阳区" onConfirm={onConfirm}><span>所在地</span></LocationPicker>)
    expect(nativePickerProps.value).toEqual(['北京市', '北京市'])
    expect(onConfirm).not.toHaveBeenCalled()
    act(() => nativePickerProps.onChange({ detail: { value: ['北京市', '北京市'] } }))
    expect(onConfirm).toHaveBeenCalledWith('北京市', '北京市')
  })

  it('supports clearing optional locations without persisting the custom label', () => {
    const onConfirm = vi.fn()
    render(<LocationPicker clearable onConfirm={onConfirm}><span>参赛地点</span></LocationPicker>)
    expect(nativePickerProps.customItem).toBe('暂不选择')
    expect(nativePickerProps.value).toEqual(['暂不选择', '暂不选择'])
    act(() => nativePickerProps.onChange({ detail: { value: ['暂不选择', '暂不选择'] } }))
    expect(onConfirm).toHaveBeenCalledWith('', '')
  })

  it('uses a clickable province/city cascader in H5', () => {
    vi.stubEnv('TARO_ENV', 'h5')
    const onConfirm = vi.fn()

    act(() => {
      root.render(
        <LocationPicker
          province="广东省"
          city="深圳市"
          clearable
          onConfirm={onConfirm}
        ><span>户籍地</span></LocationPicker>,
      )
    })

    expect(cascaderProps.value).toEqual(['广东省', '深圳市'])
    expect(cascaderProps.visible).toBe(false)
    act(() => container.querySelector('span')!.dispatchEvent(new MouseEvent('click', { bubbles: true })))
    expect(cascaderProps.visible).toBe(true)
    expect(nativePickerProps).toBeUndefined()
    expect(cascaderProps.options.find((p: any) => p.value === '福建省').children)
      .toContainEqual({ text: '厦门市', value: '厦门市' })

    act(() => cascaderProps.onChange(['福建省', '厦门市']))
    expect(onConfirm).toHaveBeenLastCalledWith('福建省', '厦门市')

    act(() => cascaderProps.onChange([cascaderProps.options[0].value]))
    expect(onConfirm).toHaveBeenLastCalledWith('', '')
    act(() => cascaderProps.onClose())
    expect(cascaderProps.visible).toBe(false)
  })

})
