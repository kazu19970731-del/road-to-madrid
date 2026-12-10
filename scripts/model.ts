import { canEnter } from '../src/data/competitions.ts'
import { seasonHonors } from '../src/engine/competitions.ts'
import { BALANCE as B, STAGES } from '../src/data/balance.ts'
import { getClub, MADRID_ID, NATIONALITIES } from '../src/data/clubs.ts'
import { getOfficialEvent } from '../src/data/officialEvents.ts'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { overall } from '../src/engine/player.ts'
import { seededRandom } from '../src/engine/random.ts'
import { makeResult } from '../src/engine/result.ts'
import { POSITIONS, SKILLS, type Career, type CareerResult } from '../src/types/game.ts'

import { chooseOption, type Policy } from './policies.ts'

export { POLICIES } from './policies.ts'

function runCareer(seed: number, policy: Policy) {
  const policyRng = seededRandom(seed ^ 0xa36bf24c)
  const position = POSITIONS[(seed - 1) % POSITIONS.length]
  const nationality = NATIONALITIES[(seed - 1) % NATIONALITIES.length]
  let career = createCareer({ name: 'サンプル選手', nationality, position }, seed)
  let madridOffer = false
  let madridAccepted = false
  for (let steps = 0; career.phase !== 'finished'; steps++) {
    if (steps > B.maxAge - B.firstAge + 6) throw new Error('The career did not end')
    const ready = career.phase === 'decision'
    const choice = ready ? chooseOption(career, policy, policyRng) : undefined
    if (ready && career.clubId !== MADRID_ID && career.choices.some(candidate => candidate.clubId === MADRID_ID)) {
      madridOffer = true
      madridAccepted ||= choice?.clubId === MADRID_ID
    }
    const next = career.phase === 'decision' && choice ? chooseCareer(career, choice.id)
      : career.phase === 'ready' ? spinSeason(career) : startCareer(career)
    if (next === career) throw new Error('The career did not advance')
    career = next
  }
  return { career, madridOffer, madridAccepted }
}

export function simulateCareer(seed: number, policy: Policy): Career {
  return runCareer(seed, policy).career
}

export function careerIssues(career: Career, result: CareerResult): string[] {
  const issues: string[] = []
  const { player, seasons, decisions, events } = career
  if (career.phase !== 'finished' || !career.retirement || result.age > B.maxAge) issues.push('retirement')
  if (SKILLS.some(skill => player.skills[skill] < 1 || player.skills[skill] > 99) ||
      [player.pot, player.rep, player.con].some(value => !Number.isInteger(value) || value < 1 || value > 99) ||
      overall(player.skills, player.position) > player.pot) issues.push('player stats')
  const reachedStages = new Set(seasons.map(season => season.stage))
  const expected = [2, 4, 6].filter(stage => reachedStages.has(stage as 2 | 4 | 6))
  if (decisions.map(decision => decision.stage).join() !== expected.join()) issues.push('decisions')
  if (seasons.some((season, index) => season.age !== B.firstAge + index ||
      season.age > STAGES[season.stage].to ||
      [season.ovrStart, season.ovr, season.pot, season.rating, season.condition].some(value => !Number.isInteger(value) || value < 1 || value > 99) ||
      season.ovr > season.pot || season.cleanSheets > season.appearances)) issues.push('season history')
  if (seasons.some(season => {
    const club = getClub(season.clubId)
    return season.honors.length !== new Set(season.honors).size ||
      (!club && (season.appearances > 0 || season.honors.length > 0 || season.international)) ||
      (season.clubId !== null && !club) ||
      Object.values(season.competitions ?? {}).reduce((sum, record) => sum + record.appearances, 0) > season.appearances ||
      (club && season.eligible.join() !== club.eligible.filter(id => canEnter(club, id)).join()) ||
      season.honors.some(honor => honor === 'worldPlayer'
        ? season.appearances < B.performance.minAwardAppearances || (club?.tier ?? 0) < B.honors.awardTier ||
          (club!.tier < (B.honors.awardContinentalMinTier ?? B.honors.awardTier) && !season.honors.includes('europe'))
        : !seasonHonors(season).includes(honor))
  })) issues.push('club or competition')
  if (decisions.some(decision => decision.stage !== 2 &&
      seasons.find(season => season.age === decision.age)?.clubId !== decision.choice.clubId)) issues.push('transfer')
  if (seasons.some(season => !season.competitions) ||
      new Set(events.map(event => event.id)).size !== events.length ||
      seasons.some(season => !season.spin || season.spin.after.OVR !== season.ovr ||
        season.spin.after.POT !== season.pot || season.spin.after.CON !== season.condition ||
        Array.from(season.spin.card.headline).length > 15 || Array.from(season.spin.card.body).length > 40)) issues.push('spin history')
  const randomEvents = new Set<number>()
  for (const event of events) {
    const season = seasons.find(entry => entry.age === event.age)
    const row = getOfficialEvent(event.id)
    if (!season || !row || event.stage !== season.stage || event.clubId !== season.clubId ||
      (row.category === 'madrid' && event.clubId !== MADRID_ID) ||
      (row.category === 'nonMadrid' && event.clubId === MADRID_ID && row.id !== 'B005') ||
      (row.id === 'B005' && event.clubId !== MADRID_ID) ||
      (row.trigger === 'retirement' && event.age !== result.age) ||
      (row.conditions.guard?.startsWith('europeWon') && !seasonHonors(season).includes('europe')) ||
      event.outcomeId !== row.outcomes[event.branch]?.id) issues.push('event')
    if (!row?.guaranteed) {
      if (randomEvents.has(event.age)) issues.push('repeated random event')
      randomEvents.add(event.age)
    }
  }
  const played = seasons.filter(season => season.clubId !== null)
  if (played.some(season => !result.clubs.some(spell => spell.clubId === season.clubId &&
      spell.from <= season.age && season.age <= spell.to)) ||
      result.stats.appearances !== played.reduce((sum, season) => sum + season.appearances, 0)) issues.push('career result')
  return issues
}

export function simulateResult(seed: number, policy: Policy) {
  const summary = runCareer(seed, policy)
  return { ...summary, result: makeResult(summary.career) }
}
