import { BALANCE as B } from '../data/balance.ts'
import { seasonHonors } from './competitions.ts'
import { MADRID_ID } from '../data/clubs.ts'
import { EVENTS, type GameEvent } from '../data/events.ts'
import type { Career, Season } from '../types/game.ts'
import { moveOverall, overall } from './player.ts'
import { ability, clamp, roll, weighted, type Random } from './random.ts'
import { modifierPoints } from './transfers.ts'

export function canTrigger(event: GameEvent, career: Career, season: Season): boolean {
  const inMadrid = season.clubId === MADRID_ID
  if ((event.category === 'madrid' && !inMadrid) || (event.category === 'nonMadrid' && inMadrid)) return false
  const previous = career.events.filter(row => row.id === event.id).at(-1)
  if (previous && (!event.repeatable || season.age - previous.age <= (event.cooldownSeasons ?? 0))) return false
  const C = event.conditions
  const madridSeasons = career.seasons.filter(previous => previous.clubId === MADRID_ID).length

  return (!C.stages || C.stages.includes(season.stage)) &&
    (!C.positions || C.positions.includes(career.player.position)) &&
    (C.maxCondition === undefined || season.condition <= C.maxCondition) &&
    (C.minAge === undefined || season.age >= C.minAge) &&
    (C.maxAge === undefined || season.age <= C.maxAge) &&
    (C.minOvr === undefined || season.ovr >= C.minOvr) &&
    (C.maxOvr === undefined || season.ovr <= C.maxOvr) &&
    (C.minAppearances === undefined || season.appearances >= C.minAppearances) &&
    (C.minMadridSeasons === undefined || madridSeasons >= C.minMadridSeasons) &&
    (!C.injury || season.injury === C.injury) &&
    (!C.honor || seasonHonors(season).includes(C.honor)) &&
    (!C.flag || career.flags.includes(C.flag)) &&
    (!C.absentFlag || !career.flags.includes(C.absentFlag)) &&
    (C.playedForMadrid === undefined || (madridSeasons > 0) === C.playedForMadrid)
}

export function applySeasonEvent(career: Career, season: Season, rng: Random, events = EVENTS): boolean {
  if (career.events.some(event => event.age === season.age)) return false
  const modifier = modifierPoints(career, 'event', season.age)
  const candidates = events.filter(event => canTrigger(event, career, season))
    .map(event => ({ event, chance: clamp(event.probability * B.events.seasonChanceScale + modifier, 0, 100) }))
    .filter(candidate => roll(rng, candidate.chance))
  const picked = weighted(rng, candidates)
  if (!picked) return false
  const { event } = picked
  const outcome = weighted(rng, event.outcomes)
  if (!outcome) return false

  const { effects } = outcome
  const { player } = career
  const prevOvr = overall(player.skills, player.position)
  player.pot = ability(Math.max(prevOvr, player.pot + (effects.pot ?? 0)))
  moveOverall(player, effects.ovr ?? 0)
  player.rep = ability(player.rep + (effects.rep ?? 0))
  player.con = ability(player.con + (effects.con ?? 0))
  season.ovr = overall(player.skills, player.position)
  season.pot = player.pot
  season.condition = player.con
  for (const effect of effects.modifiers ?? []) {
    career.modifiers.push({ target: effect.target, points: effect.points,
      startsAt: season.age + 1, expiresAt: season.age + effect.seasons })
  }
  career.flags = [...new Set([...career.flags, ...(effects.flags ?? [])])]
  career.achievements = [...new Set([...career.achievements, ...(effects.achievements ?? [])])]
  career.events.push({
    id: event.id, headline: event.headline, body: [event.presentation?.detailBody ?? event.body, outcome.text].filter(Boolean).join(' '),
    format: event.format, rarity: event.rarity, stage: season.stage, age: season.age,
    clubId: season.clubId, branch: event.outcomes.indexOf(outcome),
  })
  return effects.departure === true
}
