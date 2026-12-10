import { getClub } from '../src/data/clubs.ts'
import type { Career } from '../src/types/game.ts'

const competitions = ['league', 'cup', 'europe'] as const
type Stats = { entries: number; wins: number; credits: number }
type ClubStats = { seasons: number; league: Stats; cup: Stats; europe: Stats }
const empty = () => ({ entries: 0, wins: 0, credits: 0 })

export function competitionMetrics() {
  const clubs: Record<string, ClubStats> = {}
  const totals = { league: empty(), cup: empty(), europe: empty() }
  const winningCareers = { league: 0, cup: 0, europe: 0, any: 0 }
  const europeDistribution: Record<number, number> = {}
  let violations = 0
  let yearsWithClub = 0
  let repAt27 = 0
  let sampledAt27 = 0
  return {
    collect(career: Career) {
      const credits = { league: 0, cup: 0, europe: 0 }
      for (const season of career.seasons) {
        if (season.age === 27 && season.spin) { repAt27 += season.spin.after.REP; sampledAt27++ }
        const club = getClub(season.clubId)
        if (!club) continue
        yearsWithClub++
        const stats = clubs[club.id] ??= { seasons: 0, league: empty(), cup: empty(), europe: empty() }
        stats.seasons++
        for (const id of competitions) {
          const record = season.competitions?.[id]
          const eligible = club.eligible.includes(id) && (id !== 'europe' || club.continent === undefined || club.continent === 'europe')
          const entered = season.competitions ? Boolean(record?.entered) : season.eligible.includes(id)
          const credited = season.honors.includes(id)
          const won = season.competitions ? Boolean(record?.won) : credited
          const values = { entries: Number(entered), wins: Number(won), credits: Number(credited) }
          for (const field of ['entries', 'wins', 'credits'] as const) {
            stats[id][field] += values[field]
            totals[id][field] += values[field]
          }
          if ((!eligible && (entered || won || credited)) || (won && !entered) || (credited && (!won || (record && !record.contributed)))) violations++
          credits[id] += values.credits
        }
      }
      for (const id of competitions) winningCareers[id] += Number(credits[id] > 0)
      winningCareers.any += Number(competitions.some(id => credits[id] > 0))
      europeDistribution[credits.europe] = (europeDistribution[credits.europe] ?? 0) + 1
    },
    report: () => ({ clubs, totals, winningCareers, europeDistribution, violations, yearsWithClub,
      meanReputationAt27: sampledAt27 ? Number((repAt27 / sampledAt27).toFixed(2)) : null }),
  }
}
