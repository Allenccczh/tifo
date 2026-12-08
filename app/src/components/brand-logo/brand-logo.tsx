import { Image } from '@tarojs/components'
import verticalBlack from '@/assets/logo/tifo-vertical-black.png'
import iconBlack from '@/assets/logo/tifo-icon-black.png'
import zhaoti from '@/assets/logo/zhaoti.png'

// Curated subset of the tifo logo asset library (app/src/assets/logo/).
// Only variants referenced here get bundled, keeping the weapp package small —
// add an import + map entry when a new variant is actually needed.
const LOGO_MAP = {
  'vertical-black': verticalBlack,
  'icon-black': iconBlack,
  zhaoti,
} as const

export type BrandLogoVariant = keyof typeof LOGO_MAP

type BrandLogoProps = {
  variant?: BrandLogoVariant
  /** Rendered width; height follows the asset aspect ratio (widthFix). */
  width?: number | string
  className?: string
}

export default function BrandLogo({
  variant = 'vertical-black',
  width = 160,
  className,
}: BrandLogoProps) {
  const w = typeof width === 'number' ? `${width}px` : width
  return (
    <Image
      src={LOGO_MAP[variant]}
      className={className}
      mode="widthFix"
      style={{ width: w }}
    />
  )
}
