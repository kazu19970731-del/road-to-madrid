import type { Club, Competition, Honor, Tier } from '../types/game.ts'
import { getClub } from './clubs.ts'

export const HONOR_NAMES = {
  league: '国内リーグ', cup: '国内カップ', europe: '欧州チャンピオン杯', worldPlayer: '世界最優秀選手賞',
} as const satisfies Record<Honor, string>

export function honorName(id: Honor, clubId: string | null = null): string {
  const region = getClub(clubId)?.region
  if (region && id === 'league') return `${region}リーグ`
  if (region && id === 'cup') return `${region}カップ`
  return HONOR_NAMES[id]
}

export function canEnter(club: Club, id: Competition): boolean {
  return club.eligible.includes(id) && (id !== 'europe' || club.continent === 'europe')
}

const europe: Record<Tier, { entry: number; win: number }> = {
  1: { entry: 0, win: 0 }, 2: { entry: 0, win: 0 }, 3: { entry: 42, win: 1.25 },
  4: { entry: 64, win: 3.5 }, 5: { entry: 85, win: 7.6 }, 6: { entry: 96, win: 12 },
}

export const COMPETITION_RULES = {
  europe,
  league: { entry: 100, divisor: 320, appearanceShare: .67, minimumAppearances: 5 },
  cup: { entry: 100, divisor: 430, appearanceShare: .17, minimumAppearances: 2 },
  europePlayer: { appearanceShare: .23, minimumAppearances: 3 },
  minimumRating: 55,
} as const
