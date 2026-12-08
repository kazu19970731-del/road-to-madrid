import { simulateResult } from '../scripts/model.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ACHIEVEMENTS } from '../src/data/achievements.ts'
import { BALANCE as B } from '../src/data/balance.ts'
import { CLUBS, MADRID_ID, getClub } from '../src/data/clubs.ts'
import { LEGACY_EVENTS } from '../src/data/events.ts'
import { OFFICIAL_EVENTS, getOfficialEvent, type OfficialEvent } from '../src/data/officialEvents.ts'
import { chooseCareer, createCareer, spinSeason, stageAtAge, startCareer } from '../src/engine/career.ts'
import { applySeasonEvents, canTrigger } from '../src/engine/events.ts'
import { passesGuard } from '../src/engine/eventGuards.ts'
import { overall, moveOverall } from '../src/engine/player.ts'
import { ratingSnapshot, ratingChanges, seasonCard } from '../src/engine/spinResult.ts'
import { ability, type Random } from '../src/engine/random.ts'
import { modifierPoints } from '../src/engine/transfers.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'
import type { Career, EventRecord, Season, Honor } from '../src/types/game.ts'

const baseClub = 'amsterdam-oranje'
const profile = { name: '試験選手', nationality: '日本', position: 'CM' } as const
const fixed = (value: number): Random => ({ next: () => value, state: () => 123 })
const sequence = (...values: number[]): Random => ({ next: () => values.shift() ?? 0, state: () => 123 })

function year(age: number, clubId: string | null, ovr = 90): Season {
  return { age, stage: stageAtAge(age), clubId, ovrStart: ovr, ovr, pot: 94, eligible: [...(getClub(clubId)?.eligible ?? [])],
    goals: clubId ? 8 : 0, assists: clubId ? 5 : 0, appearances: clubId ? 30 : 0, cleanSheets: 0, saves: 0,
    rating: 83, clubRating: 73, injury: 'none', international: false, honors: [],
    condition: 87, salary: clubId ? 8 : 0,
  }
}

function eligibleFixture(event: OfficialEvent) {
  const { conditions: c } = event
  const age = Math.min(c.maxAge, Math.max(c.minAge, 35))
  let clubId: string | null = event.category === 'madrid' || event.id === 'B005' ? MADRID_ID
    : c.guard === 'firstDuneSeason' ? 'dune-royals' : baseClub
  const ovr = Math.min(c.maxOvr ?? 99, Math.max(c.minOvr, 90))
  const career = createCareer({ ...profile, position: c.positions?.[0] ?? 'CM' }, 20)
  career.age = age
  career.stage = stageAtAge(age)
  career.phase = 'ready'
  career.firstContract = 'direct'
  career.player.pot = Math.max(94, ovr)
  career.player.rep = 50
  career.player.con = 87
  moveOverall(career.player, ovr - overall(career.player.skills, career.player.position))
  const past = Array.from({ length: age - 15 }, (_, i) => year(i + 15, i < 3 ? null : baseClub))
  const previous = past.at(-1)!
  const season = year(age, clubId, ovr)
  season.pot = career.player.pot
  const guard = c.guard
  if (age < 18) clubId = season.clubId = null
  if (guard === 'majorInjury' || guard === 'afterA001') season.injury = 'major'
  if (guard === 'injured') season.injury = 'minor'
  if (guard === 'afterA001') {
    const prior = getOfficialEvent('A001')!
    career.events.push({ id: prior.id, headline: prior.headline, body: prior.body, rarity: prior.rarity, format: prior.format,
      age: previous.age, stage: previous.stage, clubId: previous.clubId, branch: 0, outcomeId: prior.outcomes[0].id })
  }
  if (guard === 'firstInternational' || guard === 'international') season.international = true
  if (guard === 'newClub' || guard === 'fromRival') Object.assign(previous, year(age - 1, 'barcelona-grana'))
  if (guard === 'worldPlayerNeverMadrid') season.honors = ['worldPlayer']
  if (guard === 'underdogLeagueWon' || guard === 'clubTitleWon') season.honors = ['league']
  if (guard?.startsWith('europeWon') || guard === 'underdogEuropeWon' || guard === 'threepeat' || guard === 'sixEurope') {
    season.honors = ['europe']
  }
  if (event.category === 'madrid' && guard !== 'fromRival') {
    const count = guard === 'sixEurope' ? 5 : guard === 'threepeat' ? 2 : 1
    for (const row of past.slice(-count)) {
      Object.assign(row, year(row.age, MADRID_ID))
      if (guard === 'threepeat' || guard === 'sixEurope') row.honors = ['europe']
    }
  }
  if (guard === 'fromRival') {
    Object.assign(past.at(-2)!, year(age - 2, 'barcelona-grana'))
    Object.assign(previous, year(age - 1, MADRID_ID))
  }
  if (guard === 'globetrotter') {
    Object.assign(past.at(-2)!, year(age - 2, 'kanto-orbit'))
    Object.assign(previous, year(age - 1, 'sao-aurora'))
  }
  career.clubId = clubId
  career.salary = season.salary
  career.seasons = [...past, season]
  if (event.trigger === 'retirement') career.retirement = { age, reason: '最終シーズン' }
  return { career, season }
}

const guardBreakers: Record<NonNullable<OfficialEvent['conditions']['guard']>, (career: Career, season: Season) => void> = {
  majorInjury: (_, season) => { season.injury = 'minor' },
  injured: (_, season) => { season.injury = 'none' },
  afterA001: career => { career.events = [] },
  firstInternational: (career, season) => { career.seasons.find(row => row.age === season.age - 1)!.international = true },
  international: (_, season) => { season.international = false },
  newClub: (career, season) => { career.seasons.at(-2)!.clubId = season.clubId },
  firstDuneSeason: (career, season) => { career.seasons.at(-2)!.clubId = season.clubId },
  firstMadridSeason: (career, season) => { career.seasons.at(-2)!.clubId = season.clubId },
  worldPlayerNeverMadrid: career => { career.seasons.at(-2)!.clubId = MADRID_ID },
  underdogLeagueWon: (_, season) => { season.clubId = 'london-regent' },
  underdogEuropeWon: (_, season) => { season.clubId = 'sao-aurora' },
  longClubSpell: career => { career.seasons.at(-4)!.clubId = 'sao-aurora' },
  globetrotter: (career, season) => { career.seasons.filter(row => row.clubId).forEach(row => { row.clubId = season.clubId }) },
  europeWon: (_, season) => { season.eligible = [] },
  europeWonGoal: (_, season) => { season.goals = 0 },
  europeWonFourGoals: (_, season) => { season.goals = 3 },
  fromRival: career => { career.seasons.at(-3)!.clubId = baseClub },
  clubTitleWon: (_, season) => { season.honors = ['worldPlayer'] },
  threepeat: career => { career.seasons.at(-3)!.honors = [] },
  sixEurope: career => { career.seasons.at(-6)!.honors = [] },
}

for (const event of OFFICIAL_EVENTS) {
  test(`${event.id}: eligible conditions, every outcome, card and save`, () => {
    const fixture = eligibleFixture(event)
    assert.ok(canTrigger(event, fixture.career, fixture.season))
    assert.equal(canTrigger(event, fixture.career, { ...fixture.season, age: event.conditions.minAge - 1 }), false)
    assert.equal(canTrigger(event, fixture.career, { ...fixture.season, ovr: event.conditions.minOvr - 1 }), false)
    const guard = event.conditions.guard
    if (guard) {
      guardBreakers[guard](fixture.career, fixture.season)
      assert.equal(passesGuard(guard, { ...fixture, past: fixture.career.seasons.slice(0, -1) }), false)
    }
    let lower = 0
    for (const [branch, outcome] of event.outcomes.entries()) {
      const { career, season } = eligibleFixture(event)
      const before = ratingSnapshot(career.player)
      const honors = [...season.honors]
      const salary = season.salary
      const decisions = career.decisions
      // Only the selection is forced. Branch chance and effects use the real engine.
      const reason = applySeasonEvents(career, season, fixed((lower + outcome.chance / 2) / 100),
        event.trigger, [{ ...event, guaranteed: true }])
      lower += outcome.chance
      const { effects } = outcome
      const after = ratingSnapshot(career.player)
      assert.equal(career.events.at(-1)!.branch, branch)
      assert.equal(career.events.at(-1)!.outcomeId, outcome.id)
      assert.ok(career.events.at(-1)!.body.includes(outcome.text))
      const note = event.positionNotes?.[career.player.position]
      if (note) assert.ok(career.events.at(-1)!.body.includes(note))
      assert.equal(reason, effects.retire ? outcome.text : undefined)
      assert.equal(after.POT, ability(before.POT + (effects.pot ?? 0)))
      assert.equal(after.OVR, Math.min(after.POT, ability(before.OVR + (effects.ovr ?? 0))))
      assert.equal(after.REP, ability(before.REP + (effects.rep ?? 0)))
      assert.equal(after.CON, before.CON)
      assert.deepEqual(career.achievements, effects.achievements ?? [])
      assert.ok(career.achievements.every(id => ACHIEVEMENTS.some(item => item.id === id)))
      assert.deepEqual(career.modifiers, (effects.modifiers ?? []).map(row =>
        ({ target: row.target, points: row.points, startsAt: season.age + 1, expiresAt: season.age + row.seasons })))
      assert.equal(career.salary, effects.salaryMultiplier ? Math.round(salary * effects.salaryMultiplier * 100) / 100 : salary)
      assert.equal(season.salary, salary)
      assert.deepEqual(season.honors, honors)
      assert.equal(career.decisions, decisions)
      assert.equal(season.clubId, career.clubId)
      assert.equal(canTrigger(event, career, season), false)
      const card = seasonCard(career, season)
      assert.equal(card.eventId, event.id)
      assert.equal(card.body, outcome.text)
      assert.equal(card.headline, event.headline)
      assert.equal(card.rarity, event.rarity)
      assert.equal(card.visualId, event.visualId)
      assert.equal(card.animationId, event.animationId)
      season.spin = { card, before, after, eventChanges: ratingChanges(before, after), milestones: [...career.achievements] }
      career.phase = 'finished'
      career.retirement ??= { age: season.age, reason: reason ?? '試験の最終年' }
      const saved = updateCareer(newSave(), career)
      const loaded = loadSave(JSON.stringify(saved))
      assert.equal(loaded.recovered, false)
      assert.deepEqual(loaded.data.active?.events, career.events)
      assert.deepEqual(loaded.data.active?.seasons.at(-1)?.spin, JSON.parse(JSON.stringify(season.spin)))
      assert.ok(effects.achievements?.every(id => loaded.data.unlocked.includes(id)) ?? true)
      const history = loaded.data.completed[0]?.history
      assert.ok(history?.news.some(article => article.age === season.age && article.body.includes(outcome.text)))
      assert.deepEqual(updateCareer(saved, career), saved)
    }
  })
}

test('one weighted category draw, a single gate, and a guaranteed Madrid experience', () => {
  assert.equal(OFFICIAL_EVENTS.length, 75)
  assert.equal(new Set(OFFICIAL_EVENTS.map(event => event.id)).size, 75)
  assert.equal(CLUBS.length, 12)
  const a = getOfficialEvent('A021')!
  const b = getOfficialEvent('B018')!
  const c = getOfficialEvent('C020')!
  const home = eligibleFixture(b)
  applySeasonEvents(home.career, home.season, fixed(.95), 'season', [a, b])
  assert.equal(home.career.events.length, 0)
  applySeasonEvents(home.career, home.season, sequence(0, .9, .9, .99), 'season', [a, b])
  assert.equal(home.career.events[0].id, b.id)
  assert.equal(home.career.events[0].branch, b.outcomes.length - 1)
  applySeasonEvents(home.career, home.season, fixed(0), 'season', [a, b])
  assert.equal(home.career.events.length, 1)
  const madrid = eligibleFixture(c)
  assert.equal(canTrigger(b, madrid.career, madrid.season), false)
  assert.equal(canTrigger(c, home.career, home.season), false)
  applySeasonEvents(madrid.career, madrid.season, fixed(.99), 'season', [a, c])
  assert.equal(madrid.career.events[0].id, c.id)
  const later = year(madrid.season.age + 1, MADRID_ID)
  applySeasonEvents(madrid.career, later, fixed(.99), 'season', [a, getOfficialEvent('C018')!])
  assert.equal(madrid.career.events.length, 1)
  const third = eligibleFixture(a)
  const one = { ...a, weight: 1 }
  const ten = { ...a, id: 'test-heavier', weight: 10 }
  applySeasonEvents(third.career, third.season, sequence(0, .4, 0), 'season', [one, ten])
  assert.equal(third.career.events[0].id, ten.id)
})

test('simultaneous guarantees in Madrid preserve honors and are ranked, including retirement', () => {
  const { career, season } = eligibleFixture(getOfficialEvent('C022')!)
  season.honors = ['europe', 'worldPlayer'] satisfies Honor[]
  const snapshot = { ...season }
  applySeasonEvents(career, season, fixed(.999), 'season')
  applySeasonEvents(career, season, fixed(.999), 'season')
  assert.deepEqual(career.events.map(event => event.id), ['C022', 'C021'])
  assert.equal(seasonCard(career, season).eventId, 'C022')
  applySeasonEvents(career, season, fixed(0), 'retirement')
  assert.equal(career.events.length, 2)
  career.retirement = { age: season.age, reason: '最終シーズン' }
  applySeasonEvents(career, season, fixed(.999), 'retirement', undefined, snapshot)
  assert.deepEqual(career.events.map(event => event.id), ['C022', 'C021', 'C025'])
  assert.equal(seasonCard(career, season).eventId, 'C025')
  assert.deepEqual(season.honors, ['europe', 'worldPlayer'])
})

test('modifier limits use future seasons and DEV saves remain readable without new DEV draws', () => {
  const { career, season } = eligibleFixture(getOfficialEvent('A021')!)
  career.modifiers = [{ target: 'transfer', points: 8, startsAt: season.age + 1, expiresAt: season.age + 2 },
    { target: 'transfer', points: 8, startsAt: season.age + 1, expiresAt: season.age + 2 },
    { target: 'injury', points: -30, startsAt: season.age, expiresAt: season.age }]
  assert.equal(modifierPoints(career, 'transfer', season.age), 0)
  assert.equal(modifierPoints(career, 'transfer', season.age + 1), B.events.transferCap)
  assert.equal(modifierPoints(career, 'transfer', season.age + 3), 0)
  assert.equal(modifierPoints(career, 'injury'), -B.events.injuryCap)

  let old = chooseCareer(startCareer(createCareer(profile, 42)), 'elite')
  old = spinSeason(old)
  const def = LEGACY_EVENTS[0]
  const first = old.seasons[0]
  const legacy: EventRecord = { id: def.id, stage: first.stage, age: first.age, clubId: first.clubId,
    headline: def.headline, body: def.body, branch: 0, rarity: def.rarity, format: def.format }
  old.events = [legacy]
  old.achievements = ['late-bloom']
  const saved = updateCareer(newSave(), old)
  const loaded = loadSave(JSON.stringify(saved))
  assert.equal(loaded.recovered, false)
  assert.deepEqual(loaded.data.active?.events, [legacy])
  assert.ok(loaded.data.unlocked.includes('late-bloom'))
  assert.equal(seasonCard(loaded.data.active!, first).headline, def.presentation?.shortTitle)
  const next = spinSeason(loaded.data.active!)
  assert.deepEqual(next.events.filter(event => event.id.startsWith('DEV-')), [legacy])
})

test('SPIN ends a career on the chosen early retirement outcome and can show the C025 epilogue', () => {
  const early = simulateResult(421, 'balancedMadrid')
  const terminal = early.career.seasons.at(-1)!
  assert.equal(early.career.retirement?.age, 30)
  assert.equal(terminal.age, early.result.age)
  assert.equal(early.career.events.find(row => row.id === 'A016')?.outcomeId, 'A016-04')
  assert.equal(early.result.reason, getOfficialEvent('A016')!.outcomes[3].text)
  assert.equal(spinSeason(early.career), early.career)
  const final = simulateResult(33, 'balancedMadrid')
  assert.equal(final.career.seasons.at(-1)?.spin?.card.eventId, 'C025')
  assert.ok(final.career.events.some(row => row.id === 'C025'))
})
