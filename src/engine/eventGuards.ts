import { getClub, MADRID_ID } from '../data/clubs.ts'
import type { EventGuard } from '../data/officialEvents.ts'
import type { Career, Season } from '../types/game.ts'
import { seasonHonors } from './competitions.ts'

export interface EventContext {
  career: Career
  season: Season
  past: readonly Season[]
}

export function passesGuard(guard: EventGuard, { career, season, past }: EventContext): boolean {
  const honors = seasonHonors(season)
  const inMadrid = season.clubId === MADRID_ID
  const club = getClub(season.clubId)
  const europeWon = honors.includes('europe')
  switch (guard) {
    case 'majorInjury': return season.injury === 'major'
    case 'injured': return season.injury !== 'none'
    case 'afterA001': return !career.retirement && career.events.some(event => event.id === 'A001' && event.age < season.age)
    case 'firstInternational': return season.international && !past.some(row => row.international)
    case 'international': return season.international
    case 'newClub': {
      const previous = past.at(-1)
      return Boolean(previous?.clubId && season.clubId && previous.age === season.age - 1 && previous.clubId !== season.clubId)
    }
    case 'firstDuneSeason':
      return season.clubId === 'dune-royals' && !past.some(row => row.clubId === season.clubId)
    case 'firstMadridSeason':
      return inMadrid && !past.some(row => row.clubId === MADRID_ID)
    case 'worldPlayerNeverMadrid':
      return honors.includes('worldPlayer') && !inMadrid && !past.some(row => row.clubId === MADRID_ID)
    case 'underdogLeagueWon': return Boolean(club && club.tier <= 3 && honors.includes('league'))
    case 'underdogEuropeWon': return Boolean(club && club.tier <= 3 && europeWon)
    case 'longClubSpell':
      return Boolean(club && past.length >= 7 &&
        past.slice(-7).every((row, index) => row.clubId === club.id && row.age === season.age - 7 + index))
    case 'globetrotter': {
      const clubs = [...past, season].flatMap(row => getClub(row.clubId) ?? [])
      return new Set(clubs.map(row => row.id)).size >= 3 && new Set(clubs.map(row => row.region)).size >= 2
    }
    case 'europeWon': return europeWon
    case 'europeWonGoal': return europeWon && season.goals >= 1
    case 'europeWonFourGoals': return europeWon && season.goals >= 4
    case 'fromRival':
      return inMadrid && [...past].reverse().find(row => row.clubId !== MADRID_ID)?.clubId === 'barcelona-grana'
    case 'clubTitleWon': return honors.some(honor => honor !== 'worldPlayer')
    case 'threepeat':
      return inMadrid && europeWon && past.length >= 2 &&
        past.slice(-2).every((row, index) => row.age === season.age - 2 + index &&
          row.clubId === MADRID_ID && seasonHonors(row).includes('europe'))
    case 'sixEurope':
      return inMadrid && europeWon && past.filter(row => row.clubId === MADRID_ID && seasonHonors(row).includes('europe')).length >= 5
  }
}
