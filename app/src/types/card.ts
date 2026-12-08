import type { PlayerProfile } from './player'
import type { TeamProfile } from './team'

export interface CardTemplate {
  id: number
  name: string
  configJson: CardConfig
  previewUrl?: string
  enabled: boolean
  sortOrder: number
}

export interface CardConfig {
  bgColor: string
  titleColor: string
  statColor: string
  accentColor?: string
  layout: Record<string, { x: number; y: number; fontSize?: number }>
}

export type CardFieldKey = 'metrics' | 'status' | 'tactics' | 'highlights' | 'careers'
export type CardFieldOptions = Record<CardFieldKey, boolean>

export type TeamCardFieldKey = 'teamShortName' | 'teamName' | 'basics' | 'registration' | 'competition' | 'description' | 'trophyWall' | 'contact'
export type TeamCardFieldOptions = Record<TeamCardFieldKey, boolean>

export type StatusCardSubject =
  | { kind: 'player'; profile: PlayerProfile; fields: CardFieldOptions }
  | { kind: 'team'; profile: TeamProfile; fields: TeamCardFieldOptions }
