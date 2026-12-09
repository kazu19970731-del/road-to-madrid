import assert from 'node:assert/strict'
import test from 'node:test'
import { simulateResult } from '../scripts/model.ts'
import { BALANCE_VERSION } from '../src/data/balance.ts'
import { getClub } from '../src/data/clubs.ts'
import { getOfficialEvent } from '../src/data/officialEvents.ts'
import { careerHighlights } from '../src/engine/highlights.ts'
import { careerScore } from '../src/engine/careerScore.ts'
import { ordinaryGrowth, grow, moveOverall, overall } from '../src/engine/player.ts'
import { expectedPer40, seasonProduction } from '../src/engine/production.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'

test('normal positive growth tapers smoothly and fractional growth can still advance', () => {
  const table = Array.from({ length: 31 }, (_, index) => ordinaryGrowth(69 + index, 2))
  assert.equal(table[0], 2)
  assert.ok(table.every((rate, index) => index === 0 || rate <= table[index - 1]))
  assert.ok(table.at(-2)! > 0 && table.at(-2)! < 1)
  assert.equal(ordinaryGrowth(94, -3), -3)
  const { career } = simulateResult(42, 'balancedMadrid')
  const player = structuredClone(career.player)
  player.pot = 99
  moveOverall(player, 96 - overall(player.skills, player.position))
  grow(player, { age: 18, development: 88, opportunity: 75, injury: 'none' }, { next: () => 0, state: () => 1 })
  assert.equal(overall(player.skills, player.position), 97)
})

test('the reference scoring curve and league effects use playing evidence', () => {
  assert.equal(expectedPer40('CF', 80)[0], 16)
  assert.equal(expectedPer40('CF', 99)[0], 40)
  assert.ok(expectedPer40('CF', 59)[0] < expectedPer40('CF', 73)[0])
  assert.deepEqual(expectedPer40('GK', 80), [0, 0, 14, 120])
  for (const [position, goals, assists] of [['CB', 2, 1], ['SB', 2, 6], ['DM', 3, 5],
    ['CM', 5, 9], ['WG', 12, 9], ['CF', 16, 5]] as const) {
    assert.deepEqual(expectedPer40(position, 80).slice(0, 2), [goals, assists])
  }
  const player = { ...simulateResult(7, 'balancedMadrid').career.player, position: 'CF' as const, con: 88 }
  player.skills = { TEC: 95, IQ: 95, SPD: 95, MEN: 95, PHY: 95 }
  const strong = getClub('madrid-corona')!
  const sameTeamLowerLeague = { ...strong, tier: 2 as const }
  const rng = { next: () => .99, state: () => 1 }
  assert.ok(seasonProduction(player, sameTeamLowerLeague, 95, 40, 0, rng).goals >
    seasonProduction(player, strong, 95, 40, 0, rng).goals)
  assert.equal(seasonProduction(player, strong, 85, 0, 9, rng).goals, 0)
  assert.ok(seasonProduction(player, strong, 95, 50, 9, rng).goals >= 50)
})

test('career score caps its six inputs and gives match output an independent role', () => {
  const { career, result } = simulateResult(42, 'minutes')
  const played = career.seasons.filter(row => row.clubId)
  const seasons = Array.from({ length: 18 }, (_, i) => ({ ...played[0], age: i + 18, appearances: 45, rating: 95 }))
  const empty = { ...result.stats, appearances: 810, goals: 0, assists: 0, internationals: 12 }
  const noTrophies = { league: 0, cup: 0, europe: 0, worldPlayer: 0 }
  const raw = careerScore('CF', seasons, empty, 99, noTrophies)
  const output = careerScore('CF', seasons, { ...empty, goals: 480, assists: 140 }, 99,
    { league: 9, cup: 6, europe: 4, worldPlayer: 2 })
  assert.equal(output.score, 100)
  assert.deepEqual([output.ability, output.output, output.titles, output.awards, output.national, output.continuity], [25, 25, 20, 15, 10, 5])
  assert.ok(output.output > raw.output && raw.score < 60)
})

test('highlights use recorded branches, known clubs, and unique moments', () => {
  const { career, result } = simulateResult(5, 'balancedMadrid')
  const rows = careerHighlights(career, result)
  assert.equal(rows[0]?.eventId, 'C025')
  assert.ok(rows.some(row => row.age < 22) && rows.some(row => row.age >= 31))
  assert.ok(rows.length >= 3 && rows.length <= 5)
  assert.equal(new Set(rows.map(row => row.id)).size, rows.length)
  const rarities = ['N', 'R', 'SR', 'SSR', 'UR']
  assert.deepEqual(rows.map(row => rarities.indexOf(row.rarity)),
    rows.map(row => rarities.indexOf(row.rarity)).sort((a, b) => b - a))
  for (const row of rows) {
    if (row.id !== 'retirement') assert.ok(career.seasons.some(season => season.age === row.age && season.clubId === row.clubId))
    if (row.eventId) {
      const real = career.events.find(event => event.id === row.eventId && event.age === row.age)!
      assert.equal(row.summary, getOfficialEvent(real.id)!.outcomes[real.branch].text)
    }
  }
  const saved = updateCareer(newSave(), career)
  assert.deepEqual(loadSave(JSON.stringify(saved)).data.completed[0].highlights, rows)
})

test('a legacy result keeps its score, rank, stats and achievements on reload', () => {
  const { career } = simulateResult(42, 'minutes')
  const newRecord = updateCareer(newSave(), career)
  const { highlights: _highlights, balanceVersion: _newVersion, ...previous } = newRecord.completed[0]
  const historic = { ...previous, rank: 'SSS' as const, score: 100, history: previous.history && {
    ...previous.history, seasons: previous.history.seasons.map(({ balanceVersion: _version, ...season }) => season),
  } }
  const portable = { ...newRecord, active: null, completed: [historic] }
  const loaded = loadSave(JSON.stringify(portable))
  assert.deepEqual(loaded.data.completed[0], historic)
  assert.deepEqual(loaded.data.unlocked, portable.unlocked)
  assert.equal(newRecord.completed[0].balanceVersion, BALANCE_VERSION)
})
