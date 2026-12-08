import Taro from '@tarojs/taro'
import { resolveFileUrl } from './request'

/**
 * Open a full-screen, zoomable image preview (long-press to save on weapp).
 * Resolves server-relative paths to absolute URLs and silently no-ops when
 * there is no image, so callers can wire it directly to a tap handler.
 *
 * @param urls One or more image URLs (relative or absolute). Falsy entries are dropped.
 * @param current The URL to show first; defaults to the first valid url.
 */
export function previewImage(
  urls: string | null | undefined | Array<string | null | undefined>,
  current?: string | null,
): void {
  const list = (Array.isArray(urls) ? urls : [urls])
    .map((u) => resolveFileUrl(u))
    .filter((u): u is string => !!u)
  if (list.length === 0) return

  const resolvedCurrent = current ? resolveFileUrl(current) : ''
  Taro.previewImage({
    urls: list,
    current: resolvedCurrent && list.includes(resolvedCurrent) ? resolvedCurrent : list[0],
  })
}
