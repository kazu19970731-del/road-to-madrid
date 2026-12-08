import { BALANCE as B } from '../data/balance.ts'
import { MADRID_ID } from '../data/clubs.ts'
import type { Career } from '../types/game.ts'

export function earnedMilestones(career: Career): string[] {
  const earned = [...career.achievements]
  const { seasons, firstContract, player } = career
  if (firstContract === 'direct' || firstContract === 'comeback') earned.push('professional')
  if (firstContract === 'comeback') earned.push('comeback')
  if (seasons.some(season => season.clubId === MADRID_ID)) earned.push('madrid')
  if (seasons.some(season => season.honors.includes('europe'))) earned.push('europe')
  if (seasons.some(season => season.honors.includes('worldPlayer'))) earned.push('world-player')
  if (seasons.some(season => season.international)) earned.push('international')
  if (player.position === 'GK' && seasons.reduce((sum, season) => sum + season.appearances, 0) >= B.result.centuryMatches) {
    earned.push('goalkeeper')
  }
  return [...new Set(earned)]
}
