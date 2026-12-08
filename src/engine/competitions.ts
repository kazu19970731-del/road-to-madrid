import { canEnter, COMPETITION_RULES as rules } from '../data/competitions.ts'
import { getClub } from '../data/clubs.ts'
import { COMPETITIONS, type Club, type CompetitionSeason, type Honor, type Season } from '../types/game.ts'
import { roll, type Random } from './random.ts'

export function playCompetitions(club: Club, season: Season, rng: Random) {
  const records: NonNullable<Season['competitions']> = {}
  for (const id of COMPETITIONS) {
    if (!canEnter(club, id)) continue
    const europe = id === 'europe'
    const playerRules = europe ? rules.europePlayer : rules[id]
    const teamRules = europe ? rules.europe[club.tier] : rules[id]
    const entered = teamRules.entry === 100 || roll(rng, teamRules.entry)
    const winChance = europe ? rules.europe[club.tier].win : (club.trophyPower ** 2) / rules[id].divisor
    const appearances = entered ? Math.round(season.appearances * playerRules.appearanceShare) : 0
    records[id] = {
      entered, won: entered && roll(rng, winChance), appearances,
      contributed: entered && appearances >= playerRules.minimumAppearances && season.rating >= rules.minimumRating,
    } satisfies CompetitionSeason
  }
  const league = records.league
  if (league?.entered) {
    const remaining = season.appearances - (records.cup?.appearances ?? 0) - (records.europe?.appearances ?? 0)
    league.appearances = Math.min(league.appearances, remaining)
    league.contributed = league.appearances >= rules.league.minimumAppearances && season.rating >= rules.minimumRating
  }
  return records
}

export function seasonHonors(season: Season): Honor[] {
  const club = getClub(season.clubId)
  if (!club) return []
  return [...new Set(season.honors)].filter(id => {
    if (id === 'worldPlayer') return true
    if (!canEnter(club, id) || !season.eligible.includes(id)) return false
    if (!season.competitions) return true
    const result = season.competitions[id]
    return result?.entered && result.won && result.contributed
  })
}
