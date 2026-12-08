import { Empty } from '@nutui/nutui-react-taro'
import { Image } from '@tarojs/components'
import tifoIcon from '@/assets/logo/tifo-icon-black.png'

type TifoEmptyProps = {
  title?: string
  description?: string
}

// Branded empty state: the tifo emblem as a subtle watermark.
function EmptyImage() {
  return (
    <Image
      src={tifoIcon}
      style={{ width: '100%', height: '100%', opacity: 0.22 }}
      mode="aspectFit"
    />
  )
}

function TifoEmpty({ title, description = '暂无数据' }: TifoEmptyProps) {
  return <Empty image={<EmptyImage />} title={title} description={description} size="base" />
}

export default TifoEmpty
