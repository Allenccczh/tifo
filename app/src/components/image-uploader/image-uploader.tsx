import { useState, useCallback } from 'react'
import Taro from '@tarojs/taro'
import { View, Image } from '@tarojs/components'
import { Cell, Button, Loading } from '@nutui/nutui-react-taro'
import { uploadFile } from '@/services/file.service'
import { resolveFileUrl } from '@/utils/request'
import UploadHint from '@/components/upload-hint/upload-hint'

type ImageUploaderProps = {
  value: string | null
  purpose?: string
  placeholder?: string
  label?: string
  removable?: boolean
  onChange: (url: string) => void
}

function ImageUploader({ value, purpose, placeholder, label, removable = false, onChange }: ImageUploaderProps) {
  const displayLabel = label ?? placeholder ?? '点击上传图片'
  const imageSrc = value && /^(?:wxfile|file|blob|data):/.test(value) ? value : resolveFileUrl(value)
  const [loading, setLoading] = useState(false)

  const handleChoose = useCallback(async () => {
    try {
      const res = await Taro.chooseImage({ count: 1, sizeType: ['compressed'] })
      const filePath = res.tempFilePaths[0]
      setLoading(true)
      const url = await uploadFile(filePath, purpose)
      onChange(url)
    } catch (e) {
      // user cancelled or upload failed
    } finally {
      setLoading(false)
    }
  }, [purpose, onChange])

  const renderControl = () => {
    if (!label) {
      if (loading) return <Loading />
      if (value) return <Image src={imageSrc} style={{ width: '60px', height: '60px' }} mode="aspectFill" onClick={handleChoose} />
      return <Button size="small" onClick={handleChoose}>选择图片</Button>
    }

    if (loading) {
      return <Cell title={displayLabel} extra={<Loading />} />
    }

    if (value) {
      return (
        <Cell
          title={displayLabel}
          extra={<Image src={imageSrc} style={{ width: '60px', height: '60px' }} mode="aspectFill" />}
          onClick={handleChoose}
        />
      )
    }

    return (
      <Cell
        title={displayLabel}
        extra={<Button size="small" onClick={handleChoose}>选择图片</Button>}
      />
    )
  }

  return (
    <View className="image-uploader">
      {renderControl()}
      {removable && value && !loading && (
        <Button size="small" fill="outline" onClick={() => onChange('')}>删除照片</Button>
      )}
      <UploadHint />
    </View>
  )
}

export default ImageUploader
