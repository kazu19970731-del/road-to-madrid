import { ACHIEVEMENTS } from '../src/data/achievements.ts'
import { MADRID_ID } from '../src/data/clubs.ts'
import { getOfficialEvent } from '../src/data/officialEvents.ts'
import type { Career, CareerResult } from '../src/types/game.ts'

export function abilityBand(ovr: number) {
  return ovr === 99 ? '99' : ovr >= 95 ? '95–98' : ovr >= 90 ? '90–94' :
    ovr >= 85 ? '85–89' : ovr >= 80 ? '80–84' : ovr >= 70 ? '70–79' : ovr >= 60 ? '60–69' : '≤59'
}

const increment = (row: Record<string, number>, key: string) => { row[key] = (row[key] ?? 0) + 1 }
const counts = () => ({ n: 0, apps: 0, goals: 0, assists: 0, saves: 0, cleanSheets: 0, ratings: 0 })
const visible = new Set<string>(ACHIEVEMENTS.filter(row => !('secret' in row)).map(row => row.id))
type Totals = ReturnType<typeof counts>

function add(row: Totals, stats: { appearances: number; goals: number; assists: number; saves: number; cleanSheets: number }, rating = 0) {
  row.n++
  row.apps += stats.appearances
  row.goals += stats.goals
  row.assists += stats.assists
  row.saves += stats.saves
  row.cleanSheets += stats.cleanSheets
  row.ratings += rating
}

export function balanceMetrics() {
  const peaks: Record<string, number> = {}
  const talent: Record<string, Record<string, number>> = {}
  const score: Record<string, number> = {}
  const seasonsByPosition: Record<string, Record<string, Totals>> = {}
  const positions: Record<string, Totals> = {}
  const releaseEvents: Record<string, Record<string, number>> = { draw: {}, guaranteed: {}, firstMadridDraw: {}, main: {}, secondary: {}, ordinary: {} }
  const appearances: number[] = []
  const collection: Record<string, { n: number; unlocked: number }> = {}
  const achievementCounts: Record<string, number> = {}
  let fiftyGoals = 0
  let proSeasons = 0
  let maxGoals = 0
  let bestLowCf: { goals: number; apps: number; peak: number; seed: number } | undefined
  const gathered = new Set<string>()

  return {
    collect(career: Career, result: CareerResult) {
      increment(peaks, abilityBand(result.bestOvr))
      increment(talent[career.player.rarity] ??= {}, abilityBand(result.bestOvr))
      increment(score, String(result.score))
      const { position } = career.player
      add(positions[position] ??= counts(), result.stats)
      appearances.push(result.stats.appearances)
      if (position === 'CF' && result.bestOvr >= 70 && result.bestOvr <= 73 &&
          result.stats.goals > (bestLowCf?.goals ?? 0)) bestLowCf = {
        goals: result.stats.goals, apps: result.stats.appearances, peak: result.bestOvr, seed: career.seed,
      }
      const cards = new Map<number, string>()
      for (const season of career.seasons) {
        const card = season.spin?.card
        if (card?.eventId) cards.set(season.age, card.eventId)
        else if (card) increment(releaseEvents.ordinary, card.kind)
        if (!season.clubId) continue
        proSeasons++
        if (season.goals >= 50) fiftyGoals++
        maxGoals = Math.max(maxGoals, season.goals)
        const group = seasonsByPosition[position] ??= {}
        add(group[abilityBand(season.ovrStart)] ??= counts(), season, season.rating)
      }
      const firstMadrid = career.seasons.find(season => season.clubId === MADRID_ID)?.age ?? Infinity
      let hasMadridEvent = false
      for (const row of career.events) {
        const event = getOfficialEvent(row.id)
        const madridEvent = event?.category === 'madrid'
        const source = event?.guaranteed ? 'guaranteed'
          : madridEvent && !hasMadridEvent && row.age > firstMadrid && event?.trigger === 'season' ? 'firstMadridDraw' : 'draw'
        increment(releaseEvents[source], row.rarity)
        increment(releaseEvents[cards.get(row.age) === row.id ? 'main' : 'secondary'], row.rarity)
        if (madridEvent) hasMadridEvent = true
      }
      for (const id of result.newAchievements) {
        increment(achievementCounts, id)
        if (visible.has(id)) gathered.add(id)
      }
      const withinPlayer = (appearances.length - 1) % 100 + 1
      if ([10, 25, 50, 100].includes(withinPlayer)) {
        const checkpoint = collection[withinPlayer] ??= { n: 0, unlocked: 0 }
        checkpoint.n++
        checkpoint.unlocked += gathered.size
      }
      if (withinPlayer === 100) gathered.clear()
    },
    report() {
      const sorted = appearances.sort((a, b) => a - b)
      const middle = Math.floor(sorted.length / 2)
      return { peaks, talent, score, positions, seasonsByPosition, proSeasons, fiftyGoals, maxGoals, bestLowCf,
        releaseEvents, achievementCounts, collection, collectibleCount: visible.size,
        appearances: { average: (sorted.reduce((sum, count) => sum + count, 0) / sorted.length) || 0,
          median: sorted.length ? (sorted[middle] + sorted[Math.floor((sorted.length - 1) / 2)]) / 2 : 0,
          p99: sorted[Math.ceil(sorted.length * .99) - 1] ?? 0, maximum: sorted.at(-1) ?? 0 } }
    },
  }
}
