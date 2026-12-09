import { BALANCE as B } from '../data/balance.ts'
import type { Club, Player, Position } from '../types/game.ts'
import { between, clamp, interpolate, type Random } from './random.ts'

export const PRODUCTION_STATS = ['goals', 'assists', 'cleanSheets', 'saves'] as const
const P = B.performance

export function expectedPer40(position: Position, ovr: number) {
  const cf = interpolate(ovr, P.cfGoalsPer40)
  const factor = cf / P.per40.CF[0]
  const [goals, assists, cleanSheets, saves] = P.per40[position]
  return [
    position === 'CF' ? cf : goals * factor ** (position === 'WG' ? .85 : .68),
    assists * factor ** .64, cleanSheets * factor ** .25, saves * factor ** .16,
  ]
}

export function productionWeights(position: Position): readonly number[] {
  if (position === 'GK') return [0, 0, .48, .52]
  if (position === 'CB') return [.22, .16, .62, 0]
  if (position === 'SB') return [.18, .48, .34, 0]
  if (position === 'DM' || position === 'CM') return [.35, .65, 0, 0]
  return position === 'CF' ? [.85, .15, 0, 0] : [.58, .42, 0, 0]
}

export function seasonProduction(player: Player, club: Club | undefined, ovr: number, appearances: number, form: number, rng: Random) {
  if (!club || !appearances) return { goals: 0, assists: 0, cleanSheets: 0, saves: 0, productionRating: P.noClubRating }
  const { position, skills, con } = player
  const team = (club.trophyPower - P.standardTeam) * P.teamFactor
  const league = (P.standardLevel - P.leagueLevels[club.tier]) * P.leagueFactor
  const condition = (con - P.standardCondition) * P.conditionFactor
  const per40 = expectedPer40(position, ovr)
  const specialists = [
    skills.TEC * .55 + skills.IQ * .25 + skills.SPD * .2,
    skills.TEC * .5 + skills.IQ * .4 + skills.SPD * .1,
    skills.IQ * .5 + skills.PHY * .3 + skills.MEN * .2,
    skills.TEC * .6 + skills.PHY * .25 + skills.IQ * .15,
  ]
  const surroundings = [team + league, team + league, team + league, -team / 2 - league / 2]
  const played = per40.map((expectation, index) => {
    const skill = (specialists[index] - ovr) * P.skillFactor
    const effectiveness = 1 + surroundings[index] + skill + condition + form * P.formFactor
    const estimate = expectation * appearances / 40 * Math.max(.25, effectiveness)
    const [low, high] = P.productionVariance[index]
    return Math.round(estimate * between(rng, low, high))
  })
  const [goals, assists, cleanSheets, saves] = played
  const sheetCount = Math.min(appearances, cleanSheets)

  // Compare positions at a common reference ability. A small-sample prior limits swings after a few games.
  const weights = productionWeights(position)
  const output = [goals, assists, sheetCount, saves].reduce((sum, actual, index) => {
    const reference = P.per40[position][index] * appearances / 40 * (1 + surroundings[index])
    const relative = clamp((actual - reference) / (reference + P.normalizedMinSample[index]),
      -P.normalizedFormCap, P.normalizedFormCap)
    return sum + weights[index] * relative
  }, 0)
  return { goals, assists, cleanSheets: sheetCount, saves, productionRating: P.normalizedFormBase + output * P.normalizedFormScale }
}
