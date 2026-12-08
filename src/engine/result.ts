import { ACHIEVEMENTS } from '../data/achievements.ts'
import { BALANCE as B } from '../data/balance.ts'
import { MADRID_ID } from '../data/clubs.ts'
import type { Career, CareerResult, Spell, Stats } from '../types/game.ts'
import { overall } from './player.ts'
import { clamp } from './random.ts'

export function careerStats(career: Career): Stats {
  const stats: Stats = { seasons: 0, appearances: 0, goals: 0, assists: 0, cleanSheets: 0, saves: 0, internationals: 0 }
  for (const season of career.seasons) {
    if (!season.clubId) continue
    stats.seasons++
    stats.appearances += season.appearances
    stats.goals += season.goals
    stats.assists += season.assists
    stats.cleanSheets += season.cleanSheets
    stats.saves += season.saves
    stats.internationals += Number(season.international)
  }
  return stats
}

function clubHistory(career: Career): Spell[] {
  const history: Spell[] = []
  for (const season of career.seasons) {
    if (!season.clubId) continue
    const last = history.at(-1)
    if (last?.clubId === season.clubId && last.to === season.age - 1) last.to = season.age
    else history.push({ clubId: season.clubId, from: season.age, to: season.age })
  }
  return history
}

function madridRecord(career: Career): CareerResult['madrid'] {
  const spells = career.seasons.filter(season => season.clubId === MADRID_ID)
  if (!spells.length) return null
  const R = B.result
  const appearances = spells.reduce((total, season) => total + season.appearances, 0)
  const averageMatches = appearances / spells.length
  const rating = Math.round(spells.reduce((total, season) => total + season.clubRating, 0) / spells.length)
  const europe = spells.filter(season => season.honors.includes('europe')).length
  const awards = spells.filter(season => season.honors.includes('worldPlayer')).length
  const legend = spells.length >= R.legendSeasons && appearances >= R.legendAppearances &&
    (europe >= R.legendEurope || awards > 0) && rating >= R.legendRating
  const role = legend ? 'クラブのレジェンド'
    : rating >= R.starRating || awards > 0 ? '世界的なスター'
    : rating >= R.firstTeamRating || averageMatches >= R.starterMatches ? '安定した主力選手'
    : averageMatches >= R.backupMatches ? 'ベンチ・控え選手' : '期待外れの補強'
  return { role, seasons: spells.length, appearances, rating, europe, awards, legend }
}

export function makeResult(career: Career, alreadyUnlocked: readonly string[] = []): CareerResult {
  if (!career.retirement) throw new Error('The career is still active')
  const { player } = career
  const R = B.result
  const stats = careerStats(career)
  const clubs = clubHistory(career)
  const madrid = madridRecord(career)
  const honors = { league: 0, cup: 0, europe: 0, worldPlayer: 0 }
  for (const season of career.seasons) for (const honor of season.honors) honors[honor]++
  const bestOvr = Math.max(overall(player.skills, player.position), ...career.seasons.flatMap(season => [season.ovrStart, season.ovr]))
  const score = clamp(Math.round(bestOvr * R.ovrWeight + stats.seasons * R.seasonWeight +
    stats.appearances * R.appearanceWeight + (honors.league + honors.cup + honors.europe) * R.honorWeight +
    honors.worldPlayer * R.awardBonus + stats.internationals * R.internationalWeight), 0, 100)
  const rank = score >= R.rankFloors.S ? 'S' : score >= R.rankFloors.A ? 'A'
    : score >= R.rankFloors.B ? 'B' : score >= R.rankFloors.C ? 'C' : 'D'
  const title = madrid?.legend ? 'コロナの伝説'
    : honors.worldPlayer > 0 ? '世界の頂点を知る選手'
    : madrid ? madrid.role
    : stats.seasons === 0 ? 'プロを夢見た挑戦者'
    : career.retirement.age < R.earlyPromiseAge ? '駆け抜けた若き才能'
    : honors.europe > 0 ? '欧州を制した選手'
    : career.firstContract === 'comeback' ? '下部リーグからの逆襲'
    : career.retirement.age >= R.veteranAge ? 'ピッチに生きたベテラン'
    : clubs.length >= R.clubJourneyCount ? 'リーグを渡った旅人' : 'クラブを支えた選手'

  const earned: Record<string, boolean> = {
    professional: career.firstContract === 'direct' || career.firstContract === 'comeback',
    comeback: career.firstContract === 'comeback', madrid: Boolean(madrid), legend: madrid?.legend === true,
    europe: honors.europe > 0, 'world-player': honors.worldPlayer > 0, international: stats.internationals > 0,
    goalkeeper: player.position === 'GK' && stats.appearances >= R.centuryMatches,
    veteran: career.retirement.age >= R.veteranAge,
  }
  const newAchievements = ACHIEVEMENTS.filter(row => !alreadyUnlocked.includes(row.id) &&
    (earned[row.id] || career.achievements.includes(row.id))).map(row => row.id)
  return {
    id: career.id, profile: { name: player.name, nationality: player.nationality, position: player.position },
    ...career.retirement, rank, score, title, stats, bestOvr, clubs, honors, madrid,
    firstContract: career.firstContract, newAchievements,
    earnings: Math.round(career.seasons.reduce((total, season) => total + season.salary, 0) * 100) / 100,
  }
}
