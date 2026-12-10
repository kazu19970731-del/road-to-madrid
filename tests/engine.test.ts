import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BALANCE as B } from '../src/data/balance.ts'
import { MADRID_ID, LOWER_LEAGUE_ID } from '../src/data/clubs.ts'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { moveOverall, overall } from '../src/engine/player.ts'
import { type Random } from '../src/engine/random.ts'
import { makeResult } from '../src/engine/result.ts'
import { POSITIONS, SKILLS, type Profile } from '../src/types/game.ts'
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
  const failed = simulateResult(9, 'balancedMadrid')
  assert.equal(failed.result.firstContract, 'none')
  assert.equal(failed.result.age, 18)
  assert.equal(failed.career.decisions.length, 1)
  assert.equal(failed.result.stats.appearances, 0)
  assert.deepEqual(failed.career.seasons.map(season => season.age), [15, 16, 17])
  const comeback = simulateResult(7, 'balancedMadrid')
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
  const { career, result } = simulateResult(160, 'random')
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
  const { career, result } = simulateResult(295, 'balancedMadrid')
  assert.equal(career.player.position, 'GK')
  assert.ok(result.honors.worldPlayer > 0)
  assert.equal(result.stats.goals, 0)
  assert.ok(result.stats.saves > 0)
  assert.ok(result.newAchievements.includes('world-player'))
  assert.deepEqual(careerIssues(career, result), [])
})

test('simulation policies preserve age, valid stats, event, club and trophy history', () => {
  for (const policy of POLICIES) {
    for (let seed = 1; seed <= 120; seed++) {
      const { career, result } = simulateResult(seed, policy)
      assert.deepEqual(careerIssues(career, result), [], `${policy} seed ${seed}`)
    }
  }
})
