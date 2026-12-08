import Taro from '@tarojs/taro'
import type { PlayerCareer } from '@/types'
import { parseJsonArray } from '../helpers'
import type { CanvasContext, CardTheme } from './theme'
import { SIDE } from './theme'

export function drawRoundedRect(ctx: CanvasContext, x: number, y: number, width: number, height: number, radius: number) {
  const safeRadius = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + safeRadius, y)
  ctx.lineTo(x + width - safeRadius, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + safeRadius)
  ctx.lineTo(x + width, y + height - safeRadius)
  ctx.quadraticCurveTo(x + width, y + height, x + width - safeRadius, y + height)
  ctx.lineTo(x + safeRadius, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - safeRadius)
  ctx.lineTo(x, y + safeRadius)
  ctx.quadraticCurveTo(x, y, x + safeRadius, y)
  ctx.closePath()
}

export function fillRoundedRect(ctx: CanvasContext, x: number, y: number, width: number, height: number, radius: number, color: string) {
  ctx.fillStyle = color
  drawRoundedRect(ctx, x, y, width, height, radius)
  ctx.fill()
}

export function strokeRoundedRect(ctx: CanvasContext, x: number, y: number, width: number, height: number, radius: number, color: string) {
  ctx.strokeStyle = color
  drawRoundedRect(ctx, x, y, width, height, radius)
  ctx.stroke()
}

export function listFrom(value: unknown) {
  return parseJsonArray(value).filter(Boolean)
}

export function truncateText(ctx: CanvasContext, text: string, maxWidth: number) {
  if (ctx.measureText(text).width <= maxWidth) return text
  let next = text
  while (next.length > 0 && ctx.measureText(`${next}...`).width > maxWidth) {
    next = next.slice(0, -1)
  }
  return `${next}...`
}

export function wrapText(ctx: CanvasContext, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const paragraph of text.replace(/\r\n?/g, '\n').split('\n')) {
    let current = ''
    for (const char of paragraph) {
      const candidate = current + char
      if (ctx.measureText(candidate).width > maxWidth && current) {
        lines.push(current)
        current = char
      } else {
        current = candidate
      }
    }
    lines.push(current)
  }
  return lines
}

export function drawTextLines(ctx: CanvasContext, lines: string[], x: number, y: number, lineHeight: number) {
  lines.forEach((line, index) => ctx.fillText(line, x, y + index * lineHeight))
  return y + lines.length * lineHeight
}

export function drawWrappedText(
  ctx: CanvasContext,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number,
  maxLines: number,
) {
  const clean = text.replace(/\s+/g, ' ').trim()
  return drawTextLines(ctx, clean ? wrapText(ctx, clean, maxWidth).slice(0, maxLines) : [], x, y, lineHeight)
}

export function drawTagRow(
  ctx: CanvasContext,
  labels: string[],
  x: number,
  y: number,
  maxWidth: number,
  theme: CardTheme,
  maxRows = 2,
  measureOnly = false,
) {
  let cursorX = x
  let cursorY = y
  let rows = 1
  ctx.font = '22px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'

  for (const raw of labels.filter(Boolean).slice(0, 8)) {
    const label = truncateText(ctx, raw, 150)
    const width = Math.min(Math.max(ctx.measureText(label).width + 34, 72), 176)
    if (cursorX + width > x + maxWidth) {
      rows += 1
      if (rows > maxRows) break
      cursorX = x
      cursorY += 44
    }
    if (!measureOnly) {
      fillRoundedRect(ctx, cursorX, cursorY, width, 32, 16, theme.surfaceColor)
      ctx.fillStyle = theme.statColor
      ctx.fillText(label, cursorX + 17, cursorY + 17)
    }
    cursorX += width + 10
  }

  return cursorY + 42
}

export function drawMetric(ctx: CanvasContext, x: number, y: number, width: number, label: string, value: string, theme: CardTheme) {
  fillRoundedRect(ctx, x, y, width, 96, 18, theme.surfaceColor)
  strokeRoundedRect(ctx, x, y, width, 96, 18, theme.lineColor)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.font = '20px sans-serif'
  ctx.fillStyle = theme.subtleColor
  ctx.fillText(label, x + 22, y + 18)
  ctx.font = 'bold 30px sans-serif'
  if (ctx.measureText(value || '-').width > width - 44) {
    ctx.font = 'bold 26px sans-serif'
  }
  ctx.fillStyle = theme.titleColor
  ctx.fillText(truncateText(ctx, value || '-', width - 44), x + 22, y + 48)
}

export function drawSectionTitle(ctx: CanvasContext, y: number, title: string, theme: CardTheme) {
  fillRoundedRect(ctx, SIDE, y + 7, 8, 28, 4, theme.accentColor)
  ctx.fillStyle = theme.titleColor
  ctx.font = 'bold 28px sans-serif'
  ctx.textAlign = 'left'
  ctx.textBaseline = 'top'
  ctx.fillText(title, SIDE + 20, y)
}

export function drawPitchMarks(ctx: CanvasContext, theme: CardTheme) {
  ctx.strokeStyle = theme.lineColor
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(636, 168, 150, Math.PI * 0.65, Math.PI * 1.55)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(120, 1010, 190, Math.PI * 1.48, Math.PI * 0.2)
  ctx.stroke()
}

export function careerLabel(career: PlayerCareer) {
  const category = career.category === 'professional' ? '职业' : career.category === 'campus' ? '校园' : '业余'
  const dates = [career.startDate?.slice(0, 4), career.endDate?.slice(0, 4) || '至今'].filter(Boolean).join('-')
  return [career.teamName, category, dates].filter(Boolean).join(' · ')
}

/**
 * Load an image usable by canvas `drawImage`, cross-platform.
 * - Mini Program targets: download to a local temp path first (network images
 *   can't be drawn directly), then create a canvas image node.
 * - H5: a standard cross-origin Image.
 * Resolves to `null` on any failure so callers can fall back to a placeholder.
 */
function loadCanvasImage(canvas: any, url: string): Promise<{ image: any; width: number; height: number } | null> {
  return new Promise((resolve) => {
    try {
      if (process.env.TARO_ENV !== 'h5') {
        Taro.getImageInfo({ src: url })
          .then((info) => {
            const img = canvas.createImage()
            img.onload = () => {
              const hasSize = img.width > 0 && img.height > 0
              resolve({ image: img, width: hasSize ? img.width : info.width, height: hasSize ? img.height : info.height })
            }
            img.onerror = () => resolve(null)
            img.src = info.path
          })
          .catch(() => resolve(null))
      } else {
        const img = new Image()
        img.crossOrigin = 'anonymous'
        img.onload = () => resolve({ image: img, width: img.naturalWidth, height: img.naturalHeight })
        img.onerror = () => resolve(null)
        img.src = url
      }
    } catch {
      resolve(null)
    }
  })
}

/**
 * Draw an image with an optional rounded frame (cover-fit). Falls back to a themed
 * placeholder when there is no url or the image fails to load. Never throws, so
 * it can't break the rest of the card render.
 */
export async function drawPhoto(
  ctx: CanvasContext,
  canvas: any,
  url: string | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  radius: number,
  theme: CardTheme,
  options: { fit?: 'cover' | 'contain'; placeholder?: string; backgroundColor?: string; frame?: boolean } = {},
): Promise<void> {
  const drawPlaceholder = () => {
    fillRoundedRect(ctx, x, y, w, h, radius, theme.surfaceColor)
    strokeRoundedRect(ctx, x, y, w, h, radius, theme.lineColor)
    ctx.fillStyle = theme.subtleColor
    ctx.font = '22px sans-serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(options.placeholder || '照片', x + w / 2, y + h / 2)
    ctx.textAlign = 'left'
    ctx.textBaseline = 'top'
  }

  if (!url) {
    drawPlaceholder()
    return
  }

  const loaded = await loadCanvasImage(canvas, url)
  if (!loaded?.width || !loaded.height) {
    drawPlaceholder()
    return
  }

  // Cover-fit: crop the source so the image fills the box without distortion.
  const { image: img, width: iw, height: ih } = loaded
  const scale = Math.max(w / iw, h / ih)
  const sw = w / scale
  const sh = h / scale
  const sx = (iw - sw) / 2
  const sy = (ih - sh) / 2

  const framed = options.frame !== false
  ctx.save()
  if (framed) {
    drawRoundedRect(ctx, x, y, w, h, radius)
    ctx.clip()
  }
  try {
    if (options.fit === 'contain') {
      if (framed) fillRoundedRect(ctx, x, y, w, h, radius, options.backgroundColor || theme.surfaceColor)
      const fitScale = Math.min(w / iw, h / ih)
      const width = iw * fitScale
      const height = ih * fitScale
      ctx.drawImage(img, 0, 0, iw, ih, x + (w - width) / 2, y + (h - height) / 2, width, height)
    } else {
      ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h)
    }
  } catch {
    ctx.restore()
    drawPlaceholder()
    return
  }
  ctx.restore()
  if (framed) strokeRoundedRect(ctx, x, y, w, h, radius, theme.lineColor)
}
