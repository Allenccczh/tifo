import { Button, Input, Space } from 'antd'

export function HighlightList({ value = [], onChange }: { value?: string[]; onChange?: (items: string[]) => void }) {
  const items = value.length ? value : ['']
  return <Space direction="vertical" style={{ width: '100%' }}>
    {items.map((text, index) => <Space key={index} align="start" style={{ width: '100%' }}>
      <Input.TextArea value={text} autoSize placeholder={`第${index + 1}条经历`} onChange={(event) => onChange?.(items.map((item, i) => i === index ? event.target.value : item))} />
      <Button onClick={() => onChange?.(items.filter((_, i) => i !== index))}>删除</Button>
    </Space>)}
    <Button onClick={() => onChange?.([...items, ''])}>添加经历</Button>
  </Space>
}

export function HighlightItems({ value }: { value?: string[] }) {
  return value?.length ? <ol>{value.map((text, index) => <li key={index} style={{ whiteSpace: 'pre-wrap' }}>{text}</li>)}</ol> : <>-</>
}
