import { overall } from '../engine/player.ts'
import { MADRID_ID, clubName } from '../data/clubs.ts'
import { legendFarewell, madridDebut } from './art.ts'
import { HONOR_NAMES } from '../data/competitions.ts'
import { seasonHonors } from '../engine/competitions.ts'
import type { Career, CareerResult, RatingKey, RatingSnapshot, Season, SpinCard, SpinResult } from '../types/game.ts'

export const REVEAL_TIMINGS = { N: 600, R: 1000, SR: 2000, SSR: 4000, UR: 6000 } as const
export const WALKOUT_TIMINGS = { madrid: 8000, award: 8000, debut: 4000, remontada: 5000, europe: 6000, legend: 7000, farewell: 7000 } as const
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

export type WalkoutCue = {
  kind: keyof typeof WALKOUT_TIMINGS
  player: string
  club: string
  age: number
  detail?: string
  achievement?: string
  recognition?: boolean
}

export function completedWalkout(previous: Career, next: Career, action: 'choice' | 'spin', result?: CareerResult): WalkoutCue | undefined {
  if (action === 'choice') {
    const accepted = next.decisions.at(-1)
    if (previous.phase === 'decision' && previous.clubId !== MADRID_ID && next.clubId === MADRID_ID &&
        next.decisions.length === previous.decisions.length + 1 && accepted?.age === next.age &&
        accepted.choice.clubId === MADRID_ID) {
      return { kind: 'madrid', player: next.player.name, club: clubName(MADRID_ID), age: next.age,
        detail: `${next.player.nationality} · ${next.player.position} · 総合能力 ${overall(next.player.skills, next.player.position)}` }
    }
  } else {
    const season = next.seasons.at(-1)
    if (next.seasons.length !== previous.seasons.length + 1 || !season || season.age !== previous.age) return
    const base = { player: next.player.name, club: clubName(season.clubId), age: season.age }
    if (!previous.retirement && next.retirement && result && legendFarewell(result, season)) {
      return { ...base, kind: 'farewell', recognition: result.newAchievements.includes('legend'),
        achievement: result.newAchievements.includes('legend') ? '新規実績「コロナの伝説」' : undefined, detail: `${result.title} · ${result.stats.appearances}試合 · ${next.player.position === 'GK' ? `${result.stats.saves}セーブ` : `${result.stats.goals}得点・${result.stats.assists}アシスト`}` }
    }
    const honors = seasonHonors(season)
    if (honors.includes('worldPlayer')) return { ...base, kind: 'award',
      detail: `${season.appearances}試合 · ${next.player.position === 'GK' ? `${season.saves}セーブ` : `${season.goals}得点・${season.assists}アシスト`}` }
    if (season.clubId === MADRID_ID && honors.includes('europe')) {
      const comeback = next.events.find(row => row.age === season.age && row.clubId === MADRID_ID && row.id === 'C008' &&
        (row.outcomeId ? row.outcomeId === 'C008-01' : row.branch === 0))
      return comeback
        ? { ...base, kind: 'remontada', detail: '92分48秒の同点弾から劇的優勝！' }
        : { ...base, kind: 'europe', detail: `${HONOR_NAMES.europe}優勝${season.spin?.milestones.includes('europe') ? ' · 実績「欧州の頂点」' : ''}` }
    }
    if (madridDebut(season, previous.seasons)) {
      return { ...base, kind: 'debut', detail: `初出場シーズン · ${season.appearances}試合` }
    }
  }
  return undefined
}

export const GROWTH_REVEAL_TIME = 1150

export function revealedRating(before: number, after: number, progress: number, overall = false) {
  const [start, end] = overall ? [.73, .96] : [.29, .74]
  const phase = Math.min(1, Math.max(0, (progress - start) / (end - start)))
  return Math.round(before + (after - before) * phase)
}
