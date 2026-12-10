import common from './official-events/common.json' with { type: 'json' }
import nonMadrid from './official-events/nonMadrid.json' with { type: 'json' }
import madrid from './official-events/madrid.json' with { type: 'json' }
import type { ModifierTarget, Position, Rarity } from '../types/game.ts'

export type EventGuard = 'majorInjury' | 'injured' | 'afterA001' | 'firstInternational' | 'international' |
  'newClub' | 'firstDuneSeason' | 'firstMadridSeason' | 'worldPlayerNeverMadrid' | 'underdogLeagueWon' |
  'underdogEuropeWon' | 'longClubSpell' | 'globetrotter' | 'europeWon' | 'europeWonGoal' |
  'europeWonFourGoals' | 'fromRival' | 'clubTitleWon' | 'threepeat' | 'sixEurope'

export interface EventOutcome {
  id: string
  chance: number
  text: string
  effects: {
    ovr?: number
    pot?: number
    rep?: number
    modifiers?: readonly { target: ModifierTarget; points: number; seasons: number }[]
    achievements?: readonly string[]
    salaryMultiplier?: number
    retire?: boolean
  }
}

export interface OfficialEvent {
  id: string
  category: 'common' | 'nonMadrid' | 'madrid'
  classification: string
  rarity: Rarity
  format: 'article' | 'flash'
  headline: string
  body: string
  detailBody: string
  visualId: string
  animationId: string
  conditions: { minAge: number; maxAge: number; minOvr: number; maxOvr?: number; positions?: readonly Position[]; guard?: EventGuard }
  trigger: 'season' | 'retirement'
  weight: number
  guaranteed: boolean
  priority: number
  repeatable: boolean
  outcomes: readonly EventOutcome[]
  positionNotes?: Partial<Record<Position, string>>
}

// The supplied validator checks category, guard, position and effect values in all four JSON masters.
export const OFFICIAL_EVENTS = [...common, ...nonMadrid, ...madrid] as readonly OfficialEvent[]
const eventsById = new Map(OFFICIAL_EVENTS.map(event => [event.id, event]))
export const getOfficialEvent = (id: string) => eventsById.get(id)
