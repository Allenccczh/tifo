import { useState } from 'react'
import { Upload, Image, Button, message } from 'antd'
import { PlusOutlined, DeleteOutlined } from '@ant-design/icons'
import ImgCrop from 'antd-img-crop'
import request from '@/services/request'

interface ImageUrlUploadProps {
  value?: string
  onChange?: (url: string) => void
  purpose?: string
  maxSizeMB?: number
  /** Aspect ratio for cropping (e.g. 16/9). Omit to disable cropping. */
  aspect?: number
  /** Max output width in px after compression. Default 1920. */
  maxWidth?: number
  /** JPEG quality 0-1. Default 0.85. */
  quality?: number
}

async function compressImage(
  file: File,
  maxWidth: number,
  quality: number,
  targetBytes: number,
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif') return file
  const bitmap = await createImageBitmap(file)
  let scale = Math.min(1, maxWidth / bitmap.width)
  let q = quality
  let best: File = file

  // Try progressively more aggressive settings until we fit under targetBytes
  for (let i = 0; i < 5; i++) {
    const w = Math.max(1, Math.round(bitmap.width * scale))
    const h = Math.max(1, Math.round(bitmap.height * scale))
    const canvas = document.createElement('canvas')
    canvas.width = w
    canvas.height = h
    const ctx = canvas.getContext('2d')
    if (!ctx) break
    ctx.drawImage(bitmap, 0, 0, w, h)
    const blob: Blob | null = await new Promise((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', q),
    )
    if (!blob) break
    if (blob.size < best.size) {
      const name = file.name.replace(/\.[^.]+$/, '') + '.jpg'
      best = new File([blob], name, { type: 'image/jpeg' })
    }
    if (blob.size <= targetBytes) break
    // Tighten for next iteration
    q = Math.max(0.4, q - 0.15)
    scale = scale * 0.8
  }

  return best
}

export default function ImageUrlUpload({
  value,
  onChange,
  purpose,
  maxSizeMB = 5,
  aspect,
  maxWidth = 1920,
  quality = 0.85,
}: ImageUrlUploadProps) {
  const [uploading, setUploading] = useState(false)

  const handleUpload = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      message.error('只支持图片文件')
      return Upload.LIST_IGNORE
    }
    setUploading(true)
    try {
      const targetBytes = maxSizeMB * 1024 * 1024
      const compressed = await compressImage(file, maxWidth, quality, targetBytes)
      if (compressed.size > targetBytes) {
        message.error(`图片压缩后仍超过 ${maxSizeMB}MB，请换一张`)
        return false
      }
      const form = new FormData()
      form.append('file', compressed)
      const res = await request.post<unknown, { url: string }>(
        '/files/upload' + (purpose ? `?purpose=${purpose}` : ''),
        form,
        { headers: { 'Content-Type': 'multipart/form-data' } },
      )
      onChange?.(res.url)
      message.success('上传成功')
    } catch (e: any) {
      message.error(e?.message ?? '上传失败')
    } finally {
      setUploading(false)
    }
    return false
  }

  if (value) {
    return (
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 12 }}>
        <Image src={value} width={120} height={120} style={{ objectFit: 'cover', borderRadius: 4 }} />
        <Button icon={<DeleteOutlined />} onClick={() => onChange?.('')} danger>
          移除
        </Button>
      </div>
    )
  }

  const uploadEl = (
    <Upload accept="image/*" beforeUpload={handleUpload} showUploadList={false} maxCount={1}>
      <Button icon={<PlusOutlined />} loading={uploading}>
        {uploading ? '上传中' : '上传图片'}
      </Button>
    </Upload>
  )

  return aspect ? (
    <ImgCrop aspect={aspect} rotationSlider showReset modalTitle="裁剪图片">
      {uploadEl}
    </ImgCrop>
  ) : (
    uploadEl
  )
}
