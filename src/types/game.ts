export const POSITIONS = ['GK', 'CB', 'SB', 'DM', 'CM', 'WG', 'CF'] as const
export const SKILLS = ['TEC', 'SPD', 'PHY', 'IQ', 'MEN'] as const
export const CAREER_RANKS = ['SSS', 'SS', 'S', 'A', 'B', 'C', 'D'] as const

export type Position = typeof POSITIONS[number]
export type Skill = typeof SKILLS[number]
export type Skills = Record<Skill, number>
export type Stage = 1 | 2 | 3 | 4 | 5 | 6 | 7
export type Rarity = 'N' | 'R' | 'SR' | 'SSR' | 'UR'
export type GrowthType = 'early' | 'standard' | 'late' | 'veryLate'
export type Tier = 1 | 2 | 3 | 4 | 5 | 6
export const COMPETITIONS = ['league', 'cup', 'europe'] as const
export type Competition = typeof COMPETITIONS[number]
export type Honor = Competition | 'worldPlayer'
export type ModifierTarget = 'event' | 'transfer' | 'injury'

export interface Profile {
  name: string
  nationality: string
  position: Position
}
export interface Traits {
  growth: GrowthType
  injuryResistance: number
  adaptation: number
  starPower: number
  professionalism: number
  clutch: number
}
export interface Player extends Profile {
  rarity: Rarity
  skills: Skills
  pot: number
  rep: number
  con: number
  traits: Traits
}
export interface Club {
  id: string
  name: string
  region: string
  continent: 'europe' | 'other'
  tier: Tier
  development: number
  competition: number
  prestige: number
  finances: number
  trophyPower: number
  eligible: readonly Competition[]
  marketFloor: number
}
export interface Choice {
  id: string
  name: string
  description: string
  clubId: string | null
  development: number
  opportunity: number
  prestige: number
  salary: number
}
export interface Decision {
  stage: 2 | 4 | 6
  age: number
  choice: Choice
}
export interface Modifier {
  target: ModifierTarget
  points: number
  startsAt: number
  expiresAt: number
}
export interface Season {
  balanceVersion?: number
  age: number
  stage: Stage
  clubId: string | null
  ovrStart: number
  ovr: number
  pot: number
  appearances: number
  goals: number
  assists: number
  cleanSheets: number
  saves: number
  rating: number
  condition: number
  injury: 'none' | 'minor' | 'major'
  international: boolean
  eligible: Competition[]
  honors: Honor[]
  competitions?: Partial<Record<Competition, CompetitionSeason>>
  clubRating: number
  salary: number
  spin?: SpinResult
}
export interface CompetitionSeason {
  entered: boolean
  won: boolean
  appearances: number
  contributed: boolean
}
export const RATING_KEYS = ['OVR', 'POT', 'REP', 'CON', ...SKILLS] as const
export type RatingKey = typeof RATING_KEYS[number]
export type RatingSnapshot = Record<RatingKey, number>
export const SPIN_KINDS = ['normal', 'event', 'injury', 'contract', 'madrid', 'worldPlayer', 'trophy'] as const
export interface SpinCard {
  kind: typeof SPIN_KINDS[number]
  headline: string
  body: string
  rarity: Rarity
  honor?: Honor
  eventId?: string
  visualId?: string
  animationId?: string
}
export interface SpinResult {
  card: SpinCard
  before: RatingSnapshot
  after: RatingSnapshot
  eventChanges: Partial<RatingSnapshot>
  milestones: string[]
}
export interface Spell {
  clubId: string
  from: number
  to: number
}
export interface EventRecord {
  id: string
  headline: string
  body: string
  format: 'article' | 'flash'
  rarity: Rarity
  stage: Stage
  age: number
  clubId: string | null
  branch: number
  outcomeId?: string
}
export interface Career {
  id: string
  seed: number
  rngState: number
  player: Player
  stage: Stage
  phase: 'talent' | 'decision' | 'ready' | 'finished'
  age: number
  clubId: string | null
  salary: number
  academyId: string | null
  firstContract: 'pending' | 'direct' | 'comeback' | 'none'
  choices: Choice[]
  decisions: Decision[]
  seasons: Season[]
  events: EventRecord[]
  flags: string[]
  modifiers: Modifier[]
  retirement: { age: number; reason: string } | null
  achievements: string[]
}
export interface Stats {
  seasons: number
  appearances: number
  goals: number
  assists: number
  cleanSheets: number
  saves: number
  internationals: number
}
export interface CareerResult {
  balanceVersion?: number
  id: string
  profile: Profile
  age: number
  reason: string
  rank: typeof CAREER_RANKS[number]
  score: number
  title: string
  stats: Stats
  bestOvr: number
  earnings: number
  clubs: Spell[]
  honors: Record<Honor, number>
  madrid: {
    role: string
    seasons: number
    appearances: number
    rating: number
    europe: number
    awards: number
    legend: boolean
  } | null
  firstContract: Career['firstContract']
  newAchievements: string[]
  story?: CareerStory
  history?: CareerHistory
  highlights?: CareerHighlight[]
}

export interface CareerHistory {
  seasons: Season[]
  news: { age: number; headline: string; body: string }[]
}

export interface CareerStory {
  id: string
  headline: string
  feature: string
  turningPoints: { age: number; headline: string; detail: string }[]
}

export interface CareerHighlight {
  id: string
  age: number
  clubId: string | null
  rarity: Rarity
  headline: string
  summary: string
  detail: string
  visualId: string
  eventId?: string
}
