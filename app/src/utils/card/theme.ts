import { parseJsonArray } from '@/utils/helpers'
import type { CardConfig, CardFieldOptions, TeamCardFieldOptions, TeamProfile } from '@/types'

export type CardTheme = {
  bgColor: string
  titleColor: string
  statColor: string
  accentColor: string
  surfaceColor: string
  subtleColor: string
  lineColor: string
}

export type CanvasContext = any

export const CARD_WIDTH = 750
export const CARD_HEIGHT = 1200
export const SIDE = 54

export const DEFAULT_CARD_FIELDS: CardFieldOptions = {
  metrics: true,
  status: true,
  tactics: true,
  highlights: true,
  careers: true,
}

export const DEFAULT_TEAM_CARD_FIELDS: TeamCardFieldOptions = {
  teamShortName: true,
  teamName: true,
  basics: true,
  registration: true,
  competition: true,
  description: true,
  trophyWall: true,
  contact: true,
}

export function getTeamCardHeight(team: Pick<TeamProfile, 'trophyWallUrls'>, fields: Partial<TeamCardFieldOptions> = {}) {
  return fields.trophyWall !== false && parseJsonArray(team.trophyWallUrls).length ? 1500 : CARD_HEIGHT
}

function hexToRgb(hex: string) {
  const normalized = hex.replace('#', '')
  if (!/^[0-9a-f]{6}$/i.test(normalized)) return null
  return {
    red: parseInt(normalized.slice(0, 2), 16),
    green: parseInt(normalized.slice(2, 4), 16),
    blue: parseInt(normalized.slice(4, 6), 16),
  }
}

function isLightColor(hex: string) {
  const rgb = hexToRgb(hex)
  if (!rgb) return false
  return (rgb.red * 299 + rgb.green * 587 + rgb.blue * 114) / 1000 > 180
}

export function getTheme(config: CardConfig): CardTheme {
  const bgColor = config.bgColor || '#111827'
  const light = isLightColor(bgColor)
  return {
    bgColor,
    titleColor: config.titleColor || (light ? '#102018' : '#F8F5EC'),
    statColor: config.statColor || (light ? '#304238' : '#D5D9D2'),
    accentColor: (config as CardConfig & { accentColor?: string }).accentColor || '#2FBA7C',
    surfaceColor: light ? 'rgba(255,255,255,0.82)' : 'rgba(255,255,255,0.13)',
    subtleColor: light ? 'rgba(16,32,24,0.56)' : 'rgba(248,245,236,0.64)',
    lineColor: light ? 'rgba(16,32,24,0.08)' : 'rgba(248,245,236,0.08)',
  }
}
