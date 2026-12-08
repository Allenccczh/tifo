/**
 * Shared infrastructure for the TiFo custom SVG icon set.
 *
 * Renders SVG as data-URI images via <Image> for WeChat Mini Program compatibility
 * (mini program WXML has no SVG element support).
 */
import { memo } from 'react'
import { View, Image } from '@tarojs/components'

export type IconProps = {
  size?: number
  color?: string
}

export const DEFAULT_COLOR = '#14352a'

// SVG namespace, referenced by every icon's <svg xmlns> attribute.
export const S = 'http://www.w3.org/2000/svg'

// Resolve CSS variable strings to hex values for SVG data-URI rendering
const CSS_VAR_MAP: Record<string, string> = {
  'var(--tifo-color-primary)': '#0b7a48',
  'var(--tifo-color-brand-deep)': '#14352a',
  'var(--tifo-color-brand-deep-soft)': '#2a5447',
  'var(--tifo-color-brand-deep-strong)': '#0b2119',
  'var(--tifo-color-brand-accent)': '#d96a1d',
  'var(--tifo-color-brand-accent-soft)': '#e69155',
  'var(--tifo-color-surface-cream)': '#fffdf6',
  'var(--tifo-color-surface-cream-soft)': '#fffefb',
  'var(--tifo-color-surface-gold-strong)': '#e3d29c',
  'var(--tifo-color-brand-field)': '#0b7a48',
  'var(--tifo-color-domain-player)': '#0b7a48',
  'var(--tifo-color-domain-team)': '#4a8fd8',
  'var(--tifo-color-domain-match)': '#d96a1d',
  'var(--tifo-color-sky)': '#7db7f0',
  'var(--tifo-color-sky-mist-strong)': '#7f97ad',
  'var(--tifo-color-sky-clear)': '#8fc7ff',
  'currentColor': '#14352a',
}

export function rc(color: string): string {
  return CSS_VAR_MAP[color] || color
}

// --- Performance caches (module-level singletons) ---

// Avoid repeated encodeURIComponent for the same SVG string
const uriCache = new Map<string, string>()
function svgToUri(svg: string): string {
  let uri = uriCache.get(svg)
  if (!uri) {
    uri = `data:image/svg+xml,${encodeURIComponent(svg)}`
    uriCache.set(svg, uri)
  }
  return uri
}

// Stable style objects keyed by size — avoids new object refs that trigger setData
const outerStyleCache = new Map<number, Record<string, any>>()
const IMG_STYLE = { width: '100%', height: '100%' }
function getOuterStyle(size: number) {
  let s = outerStyleCache.get(size)
  if (!s) {
    s = { width: size, height: size, display: 'inline-flex', flexShrink: 0 }
    outerStyleCache.set(size, s)
  }
  return s
}

// Anonymous inner function + explicit displayName: React DevTools reads
// displayName for the memo wrapper, so the component still shows as "SvgImg"
// without an inner named expression shadowing the outer const (no-shadow).
export const SvgImg = memo(({ svg, size }: { svg: string; size: number }) => {
  return (
    <View style={getOuterStyle(size)}>
      <Image
        src={svgToUri(svg)}
        style={IMG_STYLE}
        mode="aspectFit"
      />
    </View>
  )
})

SvgImg.displayName = 'SvgImg'
