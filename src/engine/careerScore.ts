import { BALANCE as B } from '../data/balance.ts'
import type { CareerResult, Position, Season, Stats } from '../types/game.ts'
import { PRODUCTION_STATS, productionWeights } from './production.ts'
import { clamp } from './random.ts'

const R = B.result.score
const share = (amount: number) => clamp(amount, 0, 1)

export function careerScore(position: Position, seasons: readonly Season[], stats: Stats,
  bestOvr: number, honors: CareerResult['honors']) {
  const ability = 25 * share((bestOvr - R.ability.floor) / (R.ability.ceiling - R.ability.floor))
  const development = R.production
  const weights = productionWeights(position)
  const perGame = stats.appearances > 0 ? PRODUCTION_STATS.reduce((sum, key, index) => {
    const reference = B.performance.per40[position][index]
    if (!reference) return sum
    const ratio = stats[key] * 40 / stats.appearances / reference / development.benchmark
    return sum + weights[index] * share(ratio)
  }, 0) : 0
  const rating = seasons.reduce((sum, season) => sum + season.rating * season.appearances, 0) / Math.max(1, stats.appearances)
  const ratingShare = share((rating - development.ratingFloor) / (development.ratingCeiling - development.ratingFloor))
  const output = 25 * (perGame * development.outputWeight + ratingShare * (1 - development.outputWeight)) *
    Math.min(1, Math.sqrt(stats.appearances / development.fullApps))
  const titles = Math.min(20, honors.league * R.titles.league + honors.cup * R.titles.cup + honors.europe * R.titles.europe)
  const awards = Math.min(15, honors.worldPlayer * R.awardPoints)
  const national = 10 * share(stats.internationals / R.internationalSeasons)
  const continuity = 5 * share(seasons.filter(season => season.clubId && season.appearances >= R.minSeasonApps).length / R.sustainedSeasons)
  return { score: Math.floor(ability + output + titles + awards + national + continuity + 1e-9),
    ability, output, titles, awards, national, continuity }
}
