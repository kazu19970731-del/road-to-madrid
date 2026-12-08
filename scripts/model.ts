import { BALANCE as B, STAGES } from '../src/data/balance.ts'
import { getClub, MADRID_ID, NATIONALITIES } from '../src/data/clubs.ts'
import { EVENTS } from '../src/data/events.ts'
import { continueCareer, createCareer, playStage } from '../src/engine/career.ts'
import { overall } from '../src/engine/player.ts'
import { sample, seededRandom } from '../src/engine/random.ts'
import { makeResult } from '../src/engine/result.ts'
import { POSITIONS, SKILLS, type Career, type CareerResult, type Choice } from '../src/types/game.ts'

export const POLICIES = ['random', 'minutes', 'prestige'] as const
export type Policy = typeof POLICIES[number]

export function simulateCareer(seed: number, policy: Policy): Career {
  const policyRng = seededRandom(seed ^ 0xa36bf24c)
  const position = POSITIONS[(seed - 1) % POSITIONS.length]
  const nationality = NATIONALITIES[(seed - 1) % NATIONALITIES.length]
  let career = createCareer({ name: 'サンプル選手', nationality, position }, seed)
  function choose(choices: Choice[]): Choice | undefined {
    if (policy === 'random') return sample(policyRng, choices)
    const key = policy === 'minutes' ? 'opportunity' : 'prestige'
    return [...choices].sort((a, b) => b[key] - a[key])[0]
  }
  for (let steps = 0; career.phase !== 'finished'; steps++) {
    if (steps > 20) throw new Error('The career did not end')
    const next = career.phase === 'ready' ? playStage(career, choose(career.choices)?.id) : continueCareer(career)
    if (next === career) throw new Error('The career did not advance')
    career = next
  }
  return career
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
      (club && season.eligible.join() !== club.eligible.join()) ||
      season.honors.some(honor => honor === 'worldPlayer'
        ? season.appearances < B.performance.minAwardAppearances || (club?.tier ?? 0) < B.honors.awardTier
        : !season.eligible.includes(honor) || season.appearances < B.honors.minimumMatches)
  })) issues.push('club or competition')
  if (decisions.some(decision => decision.stage !== 2 &&
      seasons.find(season => season.age === decision.age)?.clubId !== decision.choice.clubId)) issues.push('transfer')
  const eventStages = new Map<number, number>()
  for (const event of events) {
    eventStages.set(event.stage, (eventStages.get(event.stage) ?? 0) + 1)
    const season = seasons.find(entry => entry.age === event.age)
    const row = EVENTS.find(candidate => candidate.id === event.id)
    if (!season || !row || event.stage !== season.stage || event.clubId !== season.clubId ||
      (row.category === 'madrid' && event.clubId !== MADRID_ID) ||
      (row.category === 'nonMadrid' && event.clubId === MADRID_ID) ||
      (row.conditions.honor && !season.honors.includes(row.conditions.honor))) issues.push('event')
  }
  if ([...eventStages.values()].some(count => count > B.events.maxPerStage)) issues.push('event volume')
  const played = seasons.filter(season => season.clubId !== null)
  if (played.some(season => !result.clubs.some(spell => spell.clubId === season.clubId &&
      spell.from <= season.age && season.age <= spell.to)) ||
      result.stats.appearances !== played.reduce((sum, season) => sum + season.appearances, 0)) issues.push('career result')
  return issues
}

export function simulateResult(seed: number, policy: Policy) {
  const career = simulateCareer(seed, policy)
  return { career, result: makeResult(career) }
}
