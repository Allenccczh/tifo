import { View } from '@tarojs/components'
import { Button, TextArea } from '@nutui/nutui-react-taro'

export default function HighlightListEditor({ value, onChange }: { value: string[]; onChange: (items: string[]) => void }) {
  const items = value.length ? value : ['']
  return (
    <View>
      {items.map((item, index) => (
        <View key={index}>
          <TextArea value={item} placeholder={`第${index + 1}条经历`} autoSize maxLength={-1}
            onChange={(text) => onChange(items.map((current, i) => i === index ? text : current))} />
          <Button size="small" fill="outline" onClick={() => onChange(items.filter((_, i) => i !== index))}>删除第{index + 1}条</Button>
        </View>
      ))}
      <Button size="small" onClick={() => onChange([...items, ''])}>添加经历</Button>
    </View>
  )
}
