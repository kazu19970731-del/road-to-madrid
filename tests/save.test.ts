import assert from 'node:assert/strict'
import { test } from 'node:test'
import { continueCareer, createCareer, playStage } from '../src/engine/career.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'
import { simulateCareer } from '../scripts/model.ts'

test('reload restores already drawn talent, offers, decisions, events and random state', () => {
  const created = createCareer({ name: 'テスト選手', nationality: '日本', position: 'GK' }, 42)
  let current = updateCareer(newSave(), created)
  for (let i = 0; i < 20 && current.active?.phase !== 'finished'; i++) {
    const before = current.active!
    const { data, recovered } = loadSave(JSON.stringify(current))
    assert.equal(recovered, false)
    assert.deepEqual(data, current)
    const advance = before.phase === 'ready' ? playStage(before, before.choices[0]?.id) : continueCareer(before)
    const replay = data.active!.phase === 'ready'
      ? playStage(data.active!, data.active!.choices[0]?.id) : continueCareer(data.active!)
    assert.deepEqual(advance, replay)
    current = updateCareer(current, advance)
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
