import assert from 'node:assert/strict'
import { test } from 'node:test'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'
import { simulateCareer } from '../scripts/model.ts'

test('reload restores already drawn talent, offers, decisions, events and random state', () => {
  const created = createCareer({ name: 'テスト選手', nationality: '日本', position: 'GK' }, 42)
  let current = updateCareer(newSave(), created)
  function advance(career: typeof created) {
    if (career.phase === 'decision') return chooseCareer(career, career.choices[0].id)
    return career.phase === 'ready' ? spinSeason(career) : startCareer(career)
  }
  for (let i = 0; i < 40 && current.active?.phase !== 'finished'; i++) {
    const before = current.active!
    const { data, recovered } = loadSave(JSON.stringify(current))
    assert.equal(recovered, false)
    assert.deepEqual(data, current)
    const next = advance(before)
    assert.deepEqual(advance(data.active!), next)
    current = updateCareer(current, next)
  }
  assert.equal(current.active?.phase, 'finished')
  assert.equal(current.completed.length, 1)
})

test('retirement is counted once and a new career preserves the collection and the record', () => {
  const initial = simulateCareer(42, 'prestige')
  const finished = updateCareer(newSave(), initial)
  assert.ok(finished.unlocked.includes('professional'))
  assert.deepEqual(updateCareer(finished, initial), finished)
  assert.deepEqual(loadSave(JSON.stringify(finished)).data, finished)
  const newCareer = createCareer(initial.player, 43)
  const replay = updateCareer(finished, newCareer)
  assert.equal(replay.active?.seed, 43)
  assert.deepEqual(replay.completed, finished.completed)
  assert.deepEqual(replay.unlocked, finished.unlocked)
  assert.deepEqual(replay.best, finished.best)
})

test('old and corrupt saves keep recoverable records and allow a fresh career', () => {
  const initial = updateCareer(newSave(), simulateCareer(42, 'minutes'))
  const oldVersion = loadSave(JSON.stringify({ ...initial, version: 0 }))
  assert.equal(oldVersion.recovered, true)
  assert.equal(oldVersion.data.active, null)
  assert.deepEqual(oldVersion.data.completed, initial.completed)
  assert.deepEqual(oldVersion.data.best, initial.best)
  const corrupted = loadSave(JSON.stringify({ ...initial, active: { age: 'invalid' } }))
  assert.equal(corrupted.recovered, true)
  assert.equal(corrupted.data.active, null)
  assert.deepEqual(corrupted.data.unlocked, initial.unlocked)
  assert.deepEqual(loadSave('{invalid'), { data: newSave(), recovered: true })
})

test('stage-era news migrates at the next unplayed age and retains a saved decision', () => {
  const finished = simulateCareer(4, 'balancedMadrid')
  let active = chooseCareer(startCareer(createCareer(finished.player, 4)), 'local')
  while (active.age < 22) active = spinSeason(active)
  const historicalSeasons = active.seasons.map(({ spin: _spin, ...season }) => season)
  const stageSave = { ...newSave(), version: 1,
    active: { ...active, phase: 'ready', seasons: historicalSeasons } }
  const loaded = loadSave(JSON.stringify(stageSave))
  assert.equal(loaded.recovered, false)
  assert.equal(loaded.data.version, 2)
  assert.equal(loaded.data.active?.phase, 'decision')
  assert.deepEqual(loaded.data.active?.seasons, historicalSeasons)
  assert.deepEqual(loaded.data.active?.choices, active.choices)
  assert.equal(loaded.data.active?.rngState, active.rngState)

  const previousNews = { ...stageSave, active: { ...stageSave.active, stage: 3, phase: 'news', choices: [] } }
  const fromNews = loadSave(JSON.stringify(previousNews))
  assert.equal(fromNews.data.active?.phase, 'decision')
  assert.equal(fromNews.data.active?.age, 22)
  assert.ok(fromNews.data.active!.choices.length > 0)
  assert.deepEqual(loadSave(JSON.stringify(previousNews)).data, fromNews.data)
  assert.equal(spinSeason(fromNews.data.active!).seasons.length, historicalSeasons.length)
})

test('mid-career unlocks are saved once, and final results retain earned badges and season history', () => {
  const finished = simulateCareer(4, 'balancedMadrid')
  let active = chooseCareer(startCareer(createCareer(finished.player, 4)), 'local')
  let data = updateCareer(newSave(), active)
  while (active.age < 18) {
    active = spinSeason(active)
    data = updateCareer(data, active)
  }
  assert.ok(data.unlocked.includes('professional'))
  assert.ok(data.earnedInActive.includes('professional'))
  assert.deepEqual(updateCareer(data, active), data)
  const result = updateCareer(data, { ...finished, id: active.id })
  assert.ok(result.completed[0].newAchievements.includes('professional'))
  assert.equal(result.completed[0].history?.seasons.length, finished.seasons.length)
  assert.deepEqual(loadSave(JSON.stringify(result)).data, result)
})
