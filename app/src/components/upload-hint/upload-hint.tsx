import { View } from '@tarojs/components'
import { UPLOAD_FORMAT_HINT } from '@/utils/labels'
import './upload-hint.scss'

type UploadHintProps = {
  text?: string
  className?: string
}

export default function UploadHint({ text = UPLOAD_FORMAT_HINT, className }: UploadHintProps) {
  return <View className={`upload-hint${className ? ` ${className}` : ''}`}>{text}</View>
}
