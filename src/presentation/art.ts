import { getOfficialEvent } from '../data/officialEvents.ts'
import type { SpinCard } from '../types/game.ts'

export const EVENT_ART = {
  injury: '/assets/events/injury.webp',
  comeback: '/assets/events/comeback.webp',
  growth: '/assets/events/growth.webp',
  awakening: '/assets/events/awakening.webp',
  match: '/assets/events/match.webp',
  goalkeeper: '/assets/events/goalkeeper.webp',
  comedy: '/assets/events/comedy.webp',
  private: '/assets/events/private.webp',
  media: '/assets/events/media.webp',
  money: '/assets/events/money.webp',
  national: '/assets/events/national.webp',
  transfer: '/assets/events/transfer.webp',
  madrid: '/assets/events/madrid.webp',
  award: '/assets/events/award.webp',
  trophy: '/assets/events/trophy.webp',
  captain: '/assets/events/captain.webp',
  retirement: '/assets/events/retirement.webp',
  remontada: '/assets/events/remontada.webp',
  golf: '/assets/events/golf.webp',
  food: '/assets/events/food.webp',
} as const

export type VisualId = keyof typeof EVENT_ART

export const WALKOUT_ART = {
  madrid: { background: '/assets/backgrounds/madrid-tunnel.webp', feature: EVENT_ART.madrid },
  award: { background: '/assets/backgrounds/world-award-stage.webp', feature: EVENT_ART.award },
} as const

const eventOverrides: Readonly<Partial<Record<string, string>>> = {
  C008: '/assets/events/C008.webp',
  C019: '/assets/events/C019.webp',
  C022: '/assets/events/C022.webp',
  C025: '/assets/events/C025.webp',
}

export function asVisualId(id: string | undefined): VisualId | undefined {
  return id && Object.hasOwn(EVENT_ART, id) ? id as VisualId : undefined
}

export function eventArtPaths(eventId: string | undefined, visualId: VisualId) {
  const custom = eventId && (eventOverrides[eventId] ??
    (/^[ABC]\d{3}$/.test(eventId) ? `/assets/events/${eventId}.webp` : undefined))
  return custom ? [custom, EVENT_ART[visualId]] : [EVENT_ART[visualId]]
}

const defaultVisual: Record<SpinCard['kind'], VisualId> = {
  normal: 'growth', event: 'match', injury: 'injury', contract: 'transfer',
  madrid: 'madrid', worldPlayer: 'award', trophy: 'trophy',
}

const victoryOutcome: Readonly<Record<string, string>> = {
  B006: 'B006-01', B007: 'B007-01', C010: 'C010-01', C011: 'C011-01', C020: 'C020-01',
}

export function resultArt(visual: VisualId, eventId?: string, outcomeText?: string): VisualId {
  if (eventId === 'B001' || eventId === 'B002') return 'media'
  if (eventId === 'B008') return 'match'
  const required = eventId && victoryOutcome[eventId]
  if (!required || !eventId) return visual
  const outcome = getOfficialEvent(eventId)?.outcomes.find(row => row.id === required)
  return outcome && outcome.text === outcomeText ? visual : 'match'
}

export function spinCardArt(card: SpinCard): VisualId {
  if (card.kind === 'contract' && card.headline === '契約に届かず') return 'match'
  return resultArt(asVisualId(card.visualId) ?? defaultVisual[card.kind], card.eventId, card.body)
}
