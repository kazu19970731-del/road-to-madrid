import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BALANCE as B } from '../src/data/balance.ts'
import { CLUBS, MADRID_ID, LOWER_LEAGUE_ID } from '../src/data/clubs.ts'
import { EVENTS, type GameEvent } from '../src/data/events.ts'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { applySeasonEvent, canTrigger } from '../src/engine/events.ts'
import { moveOverall, overall } from '../src/engine/player.ts'
import { roll, type Random } from '../src/engine/random.ts'
import { makeResult } from '../src/engine/result.ts'
import { modifierPoints } from '../src/engine/transfers.ts'
import { POSITIONS, SKILLS, type Career, type Profile, type Season } from '../src/types/game.ts'
import { careerIssues, POLICIES, simulateCareer, simulateResult } from '../scripts/model.ts'

const profile: Profile = { name: 'テスト選手', nationality: '日本', position: 'GK' }
const fixed = (value: number): Random => ({ next: () => value, state: () => 123 })

test('position weights, seeded generation and OVR bounds', () => {
  const skills = { TEC: 80, SPD: 55, PHY: 65, IQ: 70, MEN: 90 }
  assert.deepEqual(POSITIONS.map(position => overall(skills, position)), [75, 70, 69, 73, 74, 69, 72])
  assert.equal(B.rarities.reduce((sum, row) => sum + row.chance, 0), 100)
  assert.equal(B.growthTypes.reduce((sum, row) => sum + row.chance, 0), 100)
  for (let seed = 1; seed < 400; seed++) {
    const career = createCareer({ ...profile, position: POSITIONS[seed % 7] }, seed)
    const { player } = career
    const talent = B.rarities.find(row => row.id === player.rarity)!
    const ovr = overall(player.skills, player.position)
    assert.ok(ovr >= 46 && ovr <= 65 && ovr <= player.pot)
    assert.ok(player.pot >= talent.pot[0] && player.pot <= talent.pot[1])
    moveOverall(player, 500)
    assert.equal(overall(player.skills, player.position), player.pot)
    moveOverall(player, -500)
    assert.equal(overall(player.skills, player.position), 1)
    assert.ok(SKILLS.every(skill => player.skills[skill] >= 1 && player.skills[skill] <= 99))
  }
  assert.deepEqual(createCareer(profile, 81), createCareer(profile, 81))
  const injected = createCareer(profile, 81, 'injected', () => fixed(0))
  assert.equal(injected.player.rarity, 'N')
  assert.equal(injected.rngState, 123)
})

test('a normal career runs seven stages and exactly three decisions', () => {
  const career = simulateCareer(42, 'minutes')
  assert.equal(career.phase, 'finished')
  assert.deepEqual(career.decisions.map(decision => [decision.stage, decision.age]), [[2, 15], [4, 22], [6, 28]])
  assert.deepEqual([...new Set(career.seasons.map(season => season.stage))], [2, 3, 4, 5, 6, 7])
  assert.deepEqual(career.seasons.slice(0, 4).map(season => [season.age, season.stage]), [[15, 2], [16, 2], [17, 2], [18, 3]])
  assert.deepEqual(careerIssues(career, makeResult(career)), [])
  assert.deepEqual(simulateCareer(42, 'minutes'), career)
})

test('a spin advances one season, while decisions, stale ages and repeated requests cannot advance it', () => {
  const initial = createCareer(profile, 42)
  assert.equal(spinSeason(initial), initial)
  const decision = startCareer(initial)
  assert.equal(decision.phase, 'decision')
  assert.equal(startCareer(decision), decision)
  assert.equal(spinSeason(decision), decision)
  assert.equal(chooseCareer(decision, 'not-an-offer'), decision)
  const ready = chooseCareer(decision, 'local')
  assert.equal(ready.seasons.length, 0)
  assert.equal(ready.age, 15)
  const next = spinSeason(ready, 15)
  assert.equal(ready.seasons.length, 0)
  assert.equal(next.seasons.length, 1)
  assert.equal(next.age, 16)
  assert.equal(spinSeason(next, 15), next)
  assert.ok(next.seasons[0].spin)
  const snapshot = next.seasons[0].spin!
  assert.equal(snapshot.after.OVR, next.seasons[0].ovr)
  assert.equal(snapshot.before.OVR, next.seasons[0].ovrStart)
  assert.equal(snapshot.after.TEC, next.player.skills.TEC)
  assert.ok(Array.from(snapshot.card.headline).length <= 15)
  assert.ok(Array.from(snapshot.card.body).length <= 40)
})

test('the first contract can fail or lead to a lower league comeback', () => {
  const failed = simulateResult(7, 'balancedMadrid')
  assert.equal(failed.result.firstContract, 'none')
  assert.equal(failed.result.age, 18)
  assert.equal(failed.career.decisions.length, 1)
  assert.equal(failed.result.stats.appearances, 0)
  assert.deepEqual(failed.career.seasons.map(season => season.age), [15, 16, 17])
  const comeback = simulateResult(8, 'balancedMadrid')
  assert.equal(comeback.result.firstContract, 'comeback')
  assert.equal(comeback.career.seasons.find(season => season.age === 18)?.clubId, LOWER_LEAGUE_ID)
  assert.ok(comeback.result.newAchievements.includes('comeback'))
})

test('controlled early retirement skips unfinished stages and shows a result', () => {
  let career = chooseCareer(startCareer(createCareer(profile, 42)), 'local')
  while (career.age < 22) career = spinSeason(career)
  career = chooseCareer(career, career.choices[0].id)
  career.player.traits.injuryResistance = 1
  career.player.con = 1
  moveOverall(career.player, -50)
  career = spinSeason(career, 22, () => fixed(0))
  const result = spinSeason(career, 23, () => fixed(0))
  assert.equal(result.phase, 'finished')
  assert.equal(result.retirement?.age, 23)
  assert.equal(result.decisions.length, 2)
  assert.deepEqual(careerIssues(result, makeResult(result)), [])
})

test('Madrid entry continues into the final stage and can produce a club legend', () => {
  const { career, result } = simulateResult(4, 'random')
  const signed = career.decisions.find(decision => decision.choice.clubId === MADRID_ID)!
  assert.ok(signed)
  assert.equal(career.seasons.find(season => season.age === signed.age)?.clubId, MADRID_ID)
  assert.ok(career.seasons.some(season => season.stage === 7 && season.age > signed.age))
  assert.ok(result.madrid?.legend)
  assert.ok(result.madrid.seasons >= 5)
  assert.ok(result.madrid.appearances >= 150)
  assert.ok(result.madrid.europe >= 2 || result.madrid.awards > 0)
  assert.ok(result.newAchievements.includes('legend'))
})

test('a goalkeeper can win the world award without forward statistics', () => {
  const { career, result } = simulateResult(36, 'prestige')
  assert.equal(career.player.position, 'GK')
  assert.ok(result.honors.worldPlayer > 0)
  assert.equal(result.stats.goals, 0)
  assert.ok(result.stats.saves > 0)
  assert.ok(result.newAchievements.includes('world-player'))
  assert.deepEqual(careerIssues(career, result), [])
})

function eventFixture(): [Career, Season] {
  const career = createCareer(profile, 42)
  career.stage = 6
  career.age = 29
  const season: Season = {
    age: 29, stage: 6, clubId: MADRID_ID, ovrStart: 86, ovr: 87, pot: 91, eligible: ['league', 'cup', 'europe'],
    goals: 1, assists: 2, appearances: 28, cleanSheets: 10, saves: 73, rating: 85, clubRating: 74,
    injury: 'none', international: true, honors: ['europe'], condition: 87, salary: 8,
  }
  career.seasons.push({ ...season, age: 28 }, season)
  return [career, season]
}

test('event category distinguishes current and former membership, and checks flags and titles', () => {
  const [career, season] = eventFixture()
  const spectacle = EVENTS.find(row => row.id === 'DEV-M02')!
  const comeback = EVENTS.find(row => row.id === 'DEV-M03')!
  const former = EVENTS.find(row => row.id === 'DEV-013')!
  const afterTransfer = { ...season, clubId: LOWER_LEAGUE_ID }
  assert.equal(canTrigger(spectacle, career, afterTransfer), false)
  assert.equal(canTrigger(former, career, afterTransfer), true)
  career.clubId = MADRID_ID
  assert.equal(canTrigger(former, career, season), false)
  assert.equal(canTrigger(spectacle, career, season), true)
  assert.equal(canTrigger(spectacle, career, { ...season, honors: [] }), false)
  assert.equal(canTrigger(comeback, career, season), false)
  career.flags.push('madrid-disappointment')
  assert.equal(canTrigger(comeback, career, season), true)
  applySeasonEvent(career, season, fixed(0), [spectacle])
  assert.equal(canTrigger(spectacle, career, season), false)
  assert.equal(career.events[0].clubId, MADRID_ID)
})

test('event probability, outcome weights and future modifiers are separate', () => {
  const [career, season] = eventFixture()
  career.clubId = MADRID_ID
  const variant: GameEvent = {
    ...EVENTS[0], conditions: {}, probability: 30,
    outcomes: [
      { chance: 10, effects: { flags: ['first'] } },
      { chance: 90, effects: { flags: ['second'], pot: 3, ovr: 8, modifiers: [{ target: 'transfer', points: 12, seasons: 2 }] } },
    ],
  }
  assert.equal(roll(fixed(0), -20), false)
  assert.equal(roll(fixed(.999), 120), true)
  applySeasonEvent(career, season, fixed(.35), [variant])
  assert.equal(career.events.length, 0)
  applySeasonEvent(career, season, fixed(.20), [variant])
  assert.equal(career.events[0].branch, 1)
  assert.ok(career.flags.includes('second'))
  assert.ok(!career.flags.includes('first'))
  assert.equal(season.ovr, overall(career.player.skills, career.player.position))
  assert.equal(season.pot, career.player.pot)
  assert.equal(modifierPoints(career, 'transfer', 29), 0)
  assert.equal(modifierPoints(career, 'transfer', 30), 12)
  assert.equal(modifierPoints(career, 'transfer', 31), 12)
  assert.equal(modifierPoints(career, 'transfer', 32), 0)

  applySeasonEvent(career, season, fixed(0), [{ ...variant, repeatable: true }])
  assert.equal(career.events.length, 1)
  const recurring = { ...variant, repeatable: true, cooldownSeasons: 1 }
  applySeasonEvent(career, { ...season, age: 30 }, fixed(0), [recurring])
  assert.equal(career.events.length, 1)
  applySeasonEvent(career, { ...season, age: 31 }, fixed(0), [recurring])
  assert.equal(career.events.length, 2)
  for (let age = 28; age <= 32; age++) {
    const event = { ...variant, id: `DEV-TEST-${age}` }
    applySeasonEvent(career, { ...season, age }, fixed(0), [event])
  }
  assert.equal(career.events.length, 5)
  assert.equal(new Set(CLUBS.map(club => club.id)).size, 12)
  assert.equal(EVENTS.length, 20)
  assert.equal(EVENTS.filter(row => row.category === 'madrid').length, 6)
  assert.ok(EVENTS.every(row => row.id.startsWith('DEV-') &&
    row.outcomes.reduce((total, outcome) => total + outcome.chance, 0) === 100))
})

test('simulation policies preserve age, valid stats, event, club and trophy history', () => {
  for (const policy of POLICIES) {
    for (let seed = 1; seed <= 120; seed++) {
      const { career, result } = simulateResult(seed, policy)
      assert.deepEqual(careerIssues(career, result), [], `${policy} seed ${seed}`)
    }
  }
})
