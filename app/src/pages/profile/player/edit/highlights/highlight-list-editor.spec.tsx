import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import HighlightListEditor from './highlight-list-editor'

vi.mock('@nutui/nutui-react-taro', () => ({
  Space: ({ children }) => <div>{children}</div>,
  Button: ({ children, onClick }) => <button onClick={onClick}>{children}</button>,
  TextArea: ({ value, onChange, placeholder }) => <textarea value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} />,
}))

it('supports more than three items, removes the middle without shifting values, and clears all', async () => {
  let value: string[] = []
  function Editor() {
    const [items, setItems] = useState(['one\ntwo', 'second', 'third', 'fourth'])
    value = items
    return <HighlightListEditor value={items} onChange={setItems} />
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => root.render(<Editor />))
    const click = async (text: string) => act(async () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === text)!.click())
    await click('添加经历')
    expect(container.querySelectorAll('textarea')).toHaveLength(5)
    await click('删除第2条')
    expect(Array.from(container.querySelectorAll('textarea')).map((input) => input.value)).toEqual(['one\ntwo', 'third', 'fourth', ''])
    for (let i = 0; i < 4; i++) await click('删除第1条')
    expect(value).toEqual([])
    expect(container.querySelectorAll('textarea')).toHaveLength(1)
  } finally {
    await act(async () => root.unmount())
  }
})
