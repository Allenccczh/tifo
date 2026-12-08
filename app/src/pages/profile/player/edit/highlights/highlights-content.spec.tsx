import { act, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Form } from '@nutui/nutui-react-taro'
import { expect, it, vi } from 'vitest'
import EditHighlightsSection from './highlights-content'

vi.mock('@/components/image-uploader/image-uploader', () => ({ default: () => null }))
vi.mock('@tarojs/components', () => ({ View: 'div', Text: 'span', Form: 'form', Image: 'img' }))
vi.mock('@nutui/nutui-react-taro', async () => ({
  Form: (await import('@nutui/nutui-react-taro/dist/es/packages/form')).default,
  Button: ({ children, onClick }) => <button onClick={onClick}>{children}</button>,
  Space: ({ children }) => <div>{children}</div>,
  TextArea: ({ value, onChange }) => <textarea value={value} onChange={(event) => onChange(event.target.value)} />,
  Checkbox: () => null,
}))

it('keeps controlled list values inside the real NutUI form and permits adding items', async () => {
  function Editor() {
    const [form, setForm] = useState({ careerStatus: '业余', amateurHighlights: ['one', 'two', 'three', 'four'], campusHighlights: [] })
    return <Form><EditHighlightsSection form={form} set={(key, value) => setForm((previous) => ({ ...previous, [key]: value }))} toggleChip={() => {}} positions={[]} tacticalRoles={[]} /></Form>
  }
  const container = document.createElement('div')
  const root = createRoot(container)
  try {
    await act(async () => root.render(<Editor />))
    expect(Array.from(container.querySelectorAll('textarea')).map((input) => input.value)).toEqual(['one', 'two', 'three', 'four', ''])
    await act(async () => Array.from(container.querySelectorAll('button')).find((button) => button.textContent === '添加经历')!.click())
    expect(container.querySelectorAll('textarea')).toHaveLength(6)
  } finally {
    await act(async () => root.unmount())
  }
})
