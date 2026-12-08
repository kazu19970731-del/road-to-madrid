import { MADRID_ID, clubName } from '../data/clubs.ts'
import { seasonHonors } from '../engine/competitions.ts'
import type { Career, RatingKey, RatingSnapshot, Season, SpinCard, SpinResult } from '../types/game.ts'

export const REVEAL_TIMINGS = { N: 250, R: 400, SR: 700, SSR: 1500, UR: 2450 } as const
export const WALKOUT_TIMINGS = { madrid: 2800, award: 2650 } as const
export const SPIN_INTERVAL = 400

const lightByRarity = { N: 'normal', R: 'reveal', SR: 'blue', SSR: 'purple', UR: 'gold' } as const
const namedTreatments: Partial<Record<string, string>> = {
  C008: 'remontada', C019: 'seven', C022: 'six-cups', C025: 'farewell',
}
const setbackEvents = new Set(['A001', 'A003', 'A004', 'A016', 'B011'])

export function revealStyle(card: SpinCard, season: Season) {
  const light = lightByRarity[card.rarity]
  const effect = season.spin?.eventChanges
  const setback = card.kind === 'injury' || card.visualId === 'injury' ||
    (card.eventId !== undefined && setbackEvents.has(card.eventId)) ||
    (effect?.OVR ?? 0) < 0 || (effect?.POT ?? 0) < 0 || (effect?.REP ?? 0) <= -3 || (effect?.CON ?? 0) <= -3
  return {
    animation: card.animationId === light ? card.animationId : light,
    duration: REVEAL_TIMINGS[card.rarity],
    tone: card.visualId === 'retirement' ? 'farewell' : setback ? 'setback' : 'standard',
    treatment: card.eventId && namedTreatments[card.eventId],
  }
}

export function ratingDelta(key: RatingKey, now: RatingSnapshot, spin?: SpinResult) {
  const total = spin ? now[key] - spin.before[key] : 0
  const event = spin?.eventChanges[key] ?? 0
  return { total, event, ordinary: total - event }
}

export type WalkoutCue =
  | { kind: 'madrid'; player: string; club: string; age: number }
  | { kind: 'award'; player: string; club: string; age: number }

export function completedWalkout(previous: Career, next: Career, action: 'choice' | 'spin'): WalkoutCue | undefined {
  if (action === 'choice') {
    const accepted = next.decisions.at(-1)
    if (previous.phase === 'decision' && previous.clubId !== MADRID_ID && next.clubId === MADRID_ID &&
        next.decisions.length === previous.decisions.length + 1 && accepted?.age === next.age &&
        accepted.choice.clubId === MADRID_ID) {
      return { kind: 'madrid', player: next.player.name, club: clubName(MADRID_ID), age: next.age }
    }
  } else {
    const season = next.seasons.at(-1)
    if (next.seasons.length === previous.seasons.length + 1 && season?.age === previous.age &&
        seasonHonors(season).includes('worldPlayer')) {
      return { kind: 'award', player: next.player.name, club: clubName(season.clubId), age: season.age }
    }
  }
  return undefined
}
