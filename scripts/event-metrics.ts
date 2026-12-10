import { MADRID_ID } from '../src/data/clubs.ts'
import { POSITIONS, type Career, type Rarity, type CareerResult } from '../src/types/game.ts'

export function eventMetrics() {
  const ids: Record<string, number> = {}
  const branches: Record<string, Record<number, number>> = {}
  const rarities: Record<Rarity, number> = { N: 0, R: 0, SR: 0, SSR: 0, UR: 0 }
  const positions = Object.fromEntries(POSITIONS.map(position =>
    [position, { careers: 0, madrid: 0, madridEvents: 0 }]))
  let occurrences = 0
  let mainCards = 0
  let seasons = 0
  let madridEvents = 0
  let madridCareersWithEvents = 0
  let earlyRetirements = 0
  let duplicateHonors = 0
  let invalidSalaries = 0

  return {
    collect(career: Career, result: CareerResult) {
      const position = positions[career.player.position]
      position.careers++
      seasons += career.seasons.length
      const madridOccurrences = career.events.filter(event => event.id.startsWith('C') || event.id.startsWith('DEV-M')).length
      madridEvents += madridOccurrences
      if (result.madrid) {
        position.madrid++
        if (madridOccurrences > 0) {
          position.madridEvents++
          madridCareersWithEvents++
        }
      }
      if (result.age < 33 && result.firstContract !== 'none') earlyRetirements++
      for (const season of career.seasons) {
        duplicateHonors += season.honors.length - new Set(season.honors).size
        if (!Number.isFinite(season.salary) || season.salary < 0 || (season.clubId && season.salary === 0)) invalidSalaries++
        const card = season.spin?.card
        if (card && (card.kind === 'event' || 'eventId' in card && card.eventId)) mainCards++
      }
      for (const [id, total] of Object.entries(result.honors)) {
        const recorded = career.seasons.filter(season => season.honors.some(honor => honor === id)).length
        duplicateHonors += Math.max(0, total - recorded)
      }
      for (const event of career.events) {
        occurrences++
        ids[event.id] = (ids[event.id] ?? 0) + 1
        const distribution = branches[event.id] ??= {}
        distribution[event.branch] = (distribution[event.branch] ?? 0) + 1
        rarities[event.rarity]++
      }
      if (career.events.some(event => (event.id.startsWith('C') || event.id.startsWith('DEV-M')) && event.clubId !== MADRID_ID)) {
        throw new Error('Madrid-only event outside Madrid')
      }
    },
    report: () => ({ occurrences, ids, branches, rarities, positions, seasons, mainCards,
      madridEvents, madridCareersWithEvents, earlyRetirements, duplicateHonors, invalidSalaries }),
  }
}
