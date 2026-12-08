/**
 * TiFo custom SVG icon set — Sports Badge Style (运动徽章风).
 *
 * Renders SVG as data-URI images via <Image> for WeChat Mini Program compatibility
 * (mini program WXML has no SVG element support).
 *
 * Design language:
 * - Core sports icons (Trophy, Shield, Jersey, Football, ShieldCheck): FILLED with brand color
 * - Utility icons: 2.5px bold stroke for confident presence
 */
import { DEFAULT_COLOR, S, rc, SvgImg } from './icon-base'
import type { IconProps } from './icon-base'

// =============== CORE SPORTS ICONS (Filled Badge Style) ===============

export function IconTrophy({ size = 16, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M6 3h12v7a6 6 0 0 1-12 0V3z" fill="${c}"/><path d="M6 5H4.5a1.5 1.5 0 0 0 0 3H6" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/><path d="M18 5h1.5a1.5 1.5 0 0 1 0 3H18" fill="none" stroke="${c}" stroke-width="2" stroke-linecap="round"/><path d="M10 16h4v2h2v2H8v-2h2v-2z" fill="${c}"/><polygon points="12 5.5 13.09 7.76 15.5 8.13 13.75 9.84 14.18 12.24 12 11.09 9.82 12.24 10.25 9.84 8.5 8.13 10.91 7.76" fill="#fff"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconShield({ size = 16, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 2L4 6v5c0 5.25 3.4 10.15 8 12 4.6-1.85 8-6.75 8-12V6l-8-4z" fill="${c}"/><line x1="12" y1="6" x2="12" y2="18" stroke="#fff" stroke-width="1.5"/><line x1="7" y1="11" x2="17" y2="11" stroke="#fff" stroke-width="1.5"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconJersey({ size = 16, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M6.5 2H4L1 7l4 2V21h14V9l4-2-3-5h-2.5A4 4 0 0 1 12 5.5 4 4 0 0 1 6.5 2z" fill="${c}"/><path d="M9 2.5L12 5.5 15 2.5" fill="none" stroke="#fff" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/><text x="12" y="15.5" text-anchor="middle" fill="#fff" font-size="7" font-weight="bold">10</text></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconFootball({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="12" r="10" fill="${c}"/><circle cx="12" cy="12" r="7" fill="#fff"/><polygon points="12,6.6 14,8 13.3,10.3 10.7,10.3 10,8" fill="${c}"/><polygon points="10,8 10.7,10.3 8.5,11.8 7,10.2 8.2,8.1" fill="${c}"/><polygon points="14,8 15.8,8.1 17,10.2 15.5,11.8 13.3,10.3" fill="${c}"/><polygon points="8.5,11.8 10.7,10.3 12,12.2 10.7,14.2 8.3,13.5" fill="${c}"/><polygon points="15.5,11.8 15.7,13.5 13.3,14.2 12,12.2 13.3,10.3" fill="${c}"/><polygon points="12,12.2 13.3,14.2 12.5,16.2 11.5,16.2 10.7,14.2" fill="${c}"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconShieldCheck({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><path d="M12 2L4 6v5c0 5.25 3.4 10.15 8 12 4.6-1.85 8-6.75 8-12V6l-8-4z" fill="${c}"/><polyline points="9 12 11 14 15 10" fill="none" stroke="#fff" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconMedal({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="12" cy="15" r="7" fill="${c}"/><path d="M8.21 13.89L7 1h3l1 5 1-5h3l-1.21 12.89" fill="${c}"/><circle cx="12" cy="15" r="3.5" fill="none" stroke="#fff" stroke-width="1.5"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconBriefcase({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/><line x1="2" y1="13" x2="22" y2="13"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconGraduation({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 10l-10-6L2 10l10 6 10-6z"/><path d="M6 12v5c0 2 3 4 6 4s6-2 6-4v-5"/><line x1="22" y1="10" x2="22" y2="16"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconWhistle({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}"><circle cx="10" cy="14" r="8" fill="${c}"/><path d="M15 6l3-3" stroke="${c}" stroke-width="3" stroke-linecap="round"/><circle cx="10" cy="14" r="3" fill="none" stroke="#fff" stroke-width="1.5"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconUpload({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="16 16 12 12 8 16"/><line x1="12" y1="12" x2="12" y2="21"/><path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

// =============== UTILITY ICONS (Bold 2.5px Stroke) ===============

export function IconMessage({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z"/><polyline points="22 6 12 13 2 6"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconMatchReg({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><rect x="8" y="2" width="8" height="4" rx="1"/><path d="M9 14l2 2 4-4"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconStarFill({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="${c}" stroke="${c}" stroke-width="1" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconStar({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconEdit({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconCard({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconList({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconLocation({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconCheck({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconEye({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12z"/><circle cx="12" cy="12" r="3"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconBell({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconFeedback({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconAdd({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="16"/><line x1="8" y1="12" x2="16" y2="12"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconUserAdd({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="8.5" cy="7" r="4"/><line x1="20" y1="8" x2="20" y2="14"/><line x1="23" y1="11" x2="17" y2="11"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconSettings({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1.08-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1.08 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1.08 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.77 1.02 1.51 1.08H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1.08z"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconDocument({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8l-6-6z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/><line x1="10" y1="9" x2="8" y2="9"/></svg>`
  return <SvgImg svg={svg} size={size} />
}

export function IconSearch({ size = 24, color = DEFAULT_COLOR }: IconProps) {
  const c = rc(color)
  const svg = `<svg xmlns="${S}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`
  return <SvgImg svg={svg} size={size} />
}
