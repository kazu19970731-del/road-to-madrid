import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getClub, LOWER_LEAGUE_ID, MADRID_ID, choiceName } from '../src/data/clubs.ts'
import { canEnter, honorName } from '../src/data/competitions.ts'
import { displaySavedText, RATING_LABELS } from '../src/data/labels.ts'
import { createCareer } from '../src/engine/career.ts'
import { playCompetitions, seasonHonors } from '../src/engine/competitions.ts'
import { ratingSnapshot, seasonCard } from '../src/engine/spinResult.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'
import type { Career, Season } from '../src/types/game.ts'

const brazil = 'sao-aurora'
const dutch = 'amsterdam-oranje'
const player = { name: '試験選手', nationality: '日本', position: 'CF' } as const
const fixed = (value: number) => ({ next: () => value, state: () => 1 })

function season(age: number, clubId: string | null): Season {
  return { age, stage: age < 18 ? 2 : age < 22 ? 3 : 4, clubId,
    ovrStart: 87, ovr: 87, pot: 90, appearances: clubId ? 40 : 0, goals: 0, assists: 0, cleanSheets: 0,
    saves: 0, rating: 90, condition: 95, injury: 'none', international: false,
    eligible: clubId ? [...getClub(clubId)!.eligible] : [], honors: [], clubRating: 70, salary: 0 }
}

test('qualification, team entry, win and player contribution are independent', () => {
  const madrid = getClub(MADRID_ID)!
  assert.equal(playCompetitions(madrid, season(22, madrid.id), fixed(.99)).europe?.entered, false)
  const entry = playCompetitions(madrid, season(22, madrid.id), fixed(.5)).europe!
  assert.ok(entry.entered && !entry.won && entry.contributed)
  const limited = playCompetitions(madrid, { ...season(22, madrid.id), appearances: 1 }, fixed(0)).europe!
  assert.ok(limited.entered && limited.won && !limited.contributed)
  for (let appearances = 0; appearances <= 60; appearances++) {
    const records = playCompetitions(madrid, { ...season(22, madrid.id), appearances }, fixed(0))
    assert.ok(Object.values(records).reduce((sum, entry) => sum + entry.appearances, 0) <= appearances)
  }
  for (const id of [brazil, LOWER_LEAGUE_ID]) {
    const club = getClub(id)!
    assert.equal(canEnter(club, 'europe'), false)
    assert.equal(playCompetitions(club, season(22, id), fixed(0)).europe, undefined)
    assert.deepEqual(seasonHonors({ ...season(22, id), eligible: ['europe'], honors: ['europe'] }), [])
  }
  const inconsistentBrazil = { ...getClub(brazil)!, eligible: ['europe' as const] }
  assert.equal(canEnter(inconsistentBrazil, 'europe'), false)
})

test('the season card uses the winning club before a transfer and cannot carry the title into next year', () => {
  const past: Season = { ...season(21, dutch), honors: ['europe'] }
  const now = season(22, brazil)
  const career: Career = { ...createCareer(player, 5), age: 22, clubId: brazil, seasons: [past, now] }
  assert.equal(seasonCard(career, past).honor, 'europe')
  assert.equal(seasonCard(career, past).headline, '欧州チャンピオン杯優勝')
  assert.notEqual(seasonCard(career, now).kind, 'trophy')
  assert.equal(honorName('league', now.clubId), 'ブラジルリーグ')
  assert.equal(honorName('cup', past.clubId), 'オランダカップ')
  assert.equal(choiceName({ id: dutch, name: '旧保存名', clubId: dutch, description: '以前の名称',
    development: 0, opportunity: 0, prestige: 0, salary: 0 }, dutch), 'アムステルダム・オラニエに残留')
})

test('a meaningful secondary DEV event can lead a European title season, while the world award leads both', () => {
  const year = { ...season(22, MADRID_ID), honors: ['europe' as const] }
  const career = createCareer(player, 23)
  career.seasons.push(season(21, MADRID_ID))
  career.events = [{ age: 22, stage: 4, clubId: MADRID_ID, id: 'DEV-M02', branch: 0,
    headline: '90分＋3分の奇跡', body: 'テスト', rarity: 'SR', format: 'flash' }]
  assert.equal(seasonCard(career, year).kind, 'event')
  assert.deepEqual(seasonHonors(year), ['europe'])
  assert.equal(seasonCard(career, { ...year, honors: ['europe', 'worldPlayer'] }).honor, 'worldPlayer')
})

test('save repairs an impossible historical trophy without removing earlier European wins or other records', () => {
  const before = ratingSnapshot(createCareer(player, 5).player)
  const falseTitle = { ...season(22, brazil), honors: ['europe' as const, 'cup' as const],
    spin: { card: { kind: 'trophy' as const, rarity: 'SSR' as const, headline: '欧州クラウンリーグ制覇', body: 'テスト' },
      before: { ...before, OVR: 87 }, after: { ...before, OVR: 87, POT: 90, CON: 95 }, eventChanges: {}, milestones: [] } }
  const career: Career = { ...createCareer(player, 5), phase: 'finished', stage: 4, age: 22, clubId: brazil,
    firstContract: 'direct', retirement: { age: 22, reason: 'テスト' }, seasons: [
      ...Array.from({ length: 6 }, (_, i) => season(15 + i, i < 3 ? null : dutch)),
      { ...season(21, dutch), honors: ['europe'] }, falseTitle,
    ] }
  const data = updateCareer(newSave(), career)
  const { data: read, recovered } = loadSave(JSON.stringify(data))
  assert.equal(recovered, true)
  assert.deepEqual(read.active!.seasons.at(-2)?.honors, ['europe'])
  assert.deepEqual(read.active!.seasons.at(-1)?.honors, ['cup'])
  assert.equal(read.completed[0].honors.europe, 1)
  assert.equal(read.completed[0].honors.cup, 1)
  assert.equal(read.active!.seasons.at(-1)?.spin?.card.kind, 'normal')
  assert.deepEqual(read.unlocked, data.unlocked)
})

test('saved prose and live labels use the Japanese glossary', () => {
  assert.equal(Object.keys(RATING_LABELS).length, 9)
  assert.equal(displaySavedText('OVR・POT・REP・CON・TEC・SPD・PHY・IQ・MEN、Tier 5、欧州クラウンリーグ'),
    '総合能力・ポテンシャル・知名度・コンディション・テクニック・スピード・フィジカル・サッカーIQ・メンタル、クラブ格 5、欧州チャンピオン杯')
  assert.equal(displaySavedText('サッカーIQ'), 'サッカーIQ')
})
