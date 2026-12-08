import { Image } from 'antd'

export default function ImagePreviewList({ urls }: { urls?: string[] | null }) {
  return Array.isArray(urls) && urls.length ? (
    <Image.PreviewGroup>
      {urls.map((url, i) => (
        <Image key={i} src={url} width={80} height={80} style={{ objectFit: 'cover', marginRight: 8 }} />
      ))}
    </Image.PreviewGroup>
  ) : '-'
}
