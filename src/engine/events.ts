import { BALANCE as B } from '../data/balance.ts'
import { MADRID_ID } from '../data/clubs.ts'
import { OFFICIAL_EVENTS, getOfficialEvent, type OfficialEvent } from '../data/officialEvents.ts'
import type { Career, Season } from '../types/game.ts'
import { passesGuard, type EventContext } from './eventGuards.ts'
import { moveOverall, overall } from './player.ts'
import { ability, roll, weighted, type Random } from './random.ts'
import { modifierPoints } from './transfers.ts'

function matches(event: OfficialEvent, context: EventContext): boolean {
  const { career, season } = context
  const { conditions: c, category } = event
  const inMadrid = season.clubId === MADRID_ID
  if (season.age >= 18 && !season.clubId) return false
  if (category === 'madrid' && !inMadrid) return false
  if (category === 'nonMadrid' && (!season.clubId || (inMadrid && event.id !== 'B005'))) return false
  if (career.events.some(row => row.id === event.id)) return false
  return season.age >= c.minAge && season.age <= c.maxAge && season.ovr >= c.minOvr &&
    (c.maxOvr === undefined || season.ovr <= c.maxOvr) &&
    (!c.positions || c.positions.includes(career.player.position)) &&
    (!c.guard || passesGuard(c.guard, context))
}

export function canTrigger(event: OfficialEvent, career: Career, season: Season): boolean {
  return matches(event, { career, season, past: career.seasons.filter(row => row.age < season.age) })
}

const drawWeighted = (rng: Random, events: readonly OfficialEvent[]) =>
  weighted(rng, events.map(event => ({ event, chance: event.weight * B.events.drawRarity[event.rarity] })))?.event

function pickOrdinary(rng: Random, context: EventContext, candidates: readonly OfficialEvent[], trigger: OfficialEvent['trigger']) {
  const { career, season, past } = context
  const inMadrid = season.clubId === MADRID_ID
  const rules = B.events
  if (!candidates.length || career.events.some(row => row.age === season.age && getOfficialEvent(row.id))) return undefined
  if (trigger === 'retirement') {
    const candidate = drawWeighted(rng, candidates)
    const gate = rules.retirementGate * (candidate?.rarity === 'UR' ? rules.retirementUrGateScale : 1)
    return roll(rng, gate) ? candidate : undefined
  }
  const common = candidates.filter(event => event.category === 'common')
  const clubEvents = candidates.filter(event => event.category !== 'common')
  if (inMadrid && clubEvents.length && past.some(row => row.clubId === MADRID_ID) &&
      !career.events.some(row => row.id.startsWith('C'))) return drawWeighted(rng, clubEvents)
  const gate = (inMadrid ? rules.madridGate : rules.ordinaryGate) + modifierPoints(career, 'event', season.age)
  if (!roll(rng, gate)) return undefined
  if (!common.length || !clubEvents.length) return drawWeighted(rng, candidates)
  return drawWeighted(rng, roll(rng, inMadrid ? rules.madridCommonShare : rules.nonMadridCommonShare) ? common : clubEvents)
}

export function applySeasonEvents(career: Career, season: Season, rng: Random, trigger: OfficialEvent['trigger'],
  events: readonly OfficialEvent[] = OFFICIAL_EVENTS, snapshot: Season = season): string | undefined {
  if (trigger === 'retirement' && !career.retirement) return undefined
  const context = { career, season: snapshot, past: career.seasons.filter(row => row.age < season.age) }
  const eligible = events.filter(event => event.trigger === trigger && matches(event, context))
  const guaranteed = eligible.filter(event => event.guaranteed)
    .sort((a, b) => b.priority - a.priority || a.id.localeCompare(b.id))
  const selected = guaranteed.length ? guaranteed : [pickOrdinary(rng, context, eligible, trigger)]
  let reason: string | undefined
  for (const event of selected) {
    if (!event) continue
    const outcomeReason = applyOutcome(event, career, season, rng)
    reason ??= outcomeReason
  }
  return reason
}

function applyOutcome(event: OfficialEvent, career: Career, season: Season, rng: Random): string | undefined {
  const outcome = weighted(rng, event.outcomes)
  if (!outcome) return undefined
  const { effects } = outcome
  const { player } = career
  player.pot = ability(player.pot + (effects.pot ?? 0))
  moveOverall(player, effects.ovr ?? 0)
  player.rep = ability(player.rep + (effects.rep ?? 0))
  season.ovr = overall(player.skills, player.position)
  season.pot = player.pot
  if (effects.salaryMultiplier && !career.retirement && !effects.retire) {
    career.salary = Math.round(career.salary * effects.salaryMultiplier * 100) / 100
  }
  for (const effect of effects.modifiers ?? []) {
    career.modifiers.push({ target: effect.target, points: effect.points,
      startsAt: season.age + 1, expiresAt: season.age + effect.seasons })
  }
  if (effects.achievements) career.achievements = [...new Set([...career.achievements, ...effects.achievements])]
  career.events.push({
    id: event.id, headline: event.headline,
    body: [event.detailBody, outcome.text, event.positionNotes?.[player.position]].filter(Boolean).join(' '),
    format: event.format, rarity: event.rarity, stage: season.stage, age: season.age,
    clubId: season.clubId, branch: event.outcomes.indexOf(outcome), outcomeId: outcome.id,
  })
  return effects.retire && season.age >= 18 ? outcome.text : undefined
}
