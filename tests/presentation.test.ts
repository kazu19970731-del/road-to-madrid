import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { simulateResult } from '../scripts/model.ts'
import { MADRID_ID } from '../src/data/clubs.ts'
import { OFFICIAL_EVENTS } from '../src/data/officialEvents.ts'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { asVisualId, EVENT_ART, eventArtPaths, legendFarewell, madridDebut, momentArt, MOMENT_ART, resultArt, STAGE_BACKGROUNDS, spinCardArt, WALKOUT_ART } from '../src/presentation/art.ts'
import { completedWalkout, GROWTH_REVEAL_TIME, ratingDelta, revealedRating, REVEAL_TIMINGS, revealStyle, WALKOUT_TIMINGS } from '../src/presentation/spin.ts'

test('all 75 events have matching art, rarity timing and a fallback order', () => {
  const identifiers = new Set(OFFICIAL_EVENTS.map(event => event.visualId))
  assert.equal(identifiers.size, 20)
  assert.equal(Object.keys(EVENT_ART).length, 20)
  const played = simulateResult(33, 'balancedMadrid').career.seasons.at(-1)!
  for (const event of OFFICIAL_EVENTS) {
    const visual = asVisualId(event.visualId)!
    assert.ok(visual)
    assert.deepEqual(eventArtPaths(event.id, visual), [`/assets/events/${event.id}.webp`, EVENT_ART[visual]])
    const card = { kind: 'event' as const, ...event, eventId: event.id }
    const style = revealStyle(card, { ...played, spin: undefined })
    assert.equal(style.duration, REVEAL_TIMINGS[event.rarity])
    assert.equal(style.animation, event.animationId)
    if (event.visualId === 'injury') assert.equal(style.tone, 'setback')
    if (event.visualId === 'retirement') assert.equal(style.tone, 'farewell')
  }
  assert.deepEqual(eventArtPaths(undefined, 'growth'), [EVENT_ART.growth])
  assert.deepEqual(eventArtPaths('DEV-017', 'growth'), [EVENT_ART.growth])
  assert.equal(asVisualId('missing'), undefined)
  assert.deepEqual(Object.values(REVEAL_TIMINGS), [600, 1000, 2000, 4000, 6000])
  assert.deepEqual(WALKOUT_TIMINGS, { madrid: 8000, award: 8000, debut: 4000, remontada: 5000, europe: 6000, legend: 7000, farewell: 7000 })
})

test('all twenty illustrations are bundled through the existing event identifiers', () => {
  for (const [visual, path] of Object.entries(EVENT_ART)) {
    assert.equal(path, `/assets/events/${visual}.webp`)
    const file = readFileSync(new URL(`../public${path}`, import.meta.url))
    assert.equal(file.toString('ascii', 0, 4), 'RIFF')
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
  }
  assert.equal(WALKOUT_ART.madrid.feature, EVENT_ART.madrid)
  assert.equal(WALKOUT_ART.award.feature, EVENT_ART.award)
})

test('Madrid walkout requires a newly committed decision and world award requires a new honor', () => {
  const signed = simulateResult(2, 'balancedMadrid').career
  const chosen = signed.decisions.find(decision => decision.choice.clubId === MADRID_ID)!
  let career = startCareer(createCareer(signed.player, signed.seed))
  while (career.age < chosen.age) {
    const previous = career
    career = career.phase === 'decision'
      ? chooseCareer(career, signed.decisions.find(decision => decision.age === career.age)!.choice.id)
      : spinSeason(career)
    assert.equal(completedWalkout(previous, career, 'choice'), undefined)
  }
  assert.equal(completedWalkout(career, career, 'choice'), undefined)
  const other = career.choices.find(choice => choice.clubId !== MADRID_ID)!
  assert.equal(completedWalkout(career, chooseCareer(career, other.id), 'choice'), undefined)
  const joined = chooseCareer(career, chosen.choice.id)
  assert.equal(completedWalkout(career, joined, 'choice')?.kind, 'madrid')
  assert.equal(completedWalkout(joined, joined, 'choice'), undefined)
  assert.notEqual(completedWalkout(joined, spinSeason(joined), 'spin')?.kind, 'madrid')

  const full = simulateResult(143, 'random').career
  const award = full.seasons.find(season => season.honors.includes('worldPlayer'))!
  const earlier = { ...full, age: award.age, seasons: full.seasons.filter(season => season.age < award.age) }
  const newer = { ...full, age: award.age + 1, seasons: [...earlier.seasons, award] }
  assert.equal(completedWalkout(earlier, newer, 'spin')?.kind, 'award')
  const noHonor = { ...newer, seasons: [...earlier.seasons, { ...award, honors: [] }] }
  assert.equal(completedWalkout(earlier, noHonor, 'spin'), undefined)
  assert.equal(completedWalkout(newer, newer, 'spin'), undefined)
})

test('rating deltas separate an event effect from ordinary movement without mutating the spin', () => {
  const { career } = simulateResult(33, 'balancedMadrid')
  const spin = career.seasons.find(season => season.spin?.eventChanges.OVR)?.spin
  assert.ok(spin)
  const saved = JSON.stringify(spin)
  const { event, ordinary, total } = ratingDelta('OVR', spin.after, spin)
  assert.equal(event, spin.eventChanges.OVR)
  assert.equal(total, spin.after.OVR - spin.before.OVR)
  assert.equal(ordinary + event, total)
  assert.equal(JSON.stringify(spin), saved)
})

test('result art reserves celebration images for completed outcomes', () => {
  for (const id of ['B006', 'B007', 'C010', 'C011', 'C020']) {
    const event = OFFICIAL_EVENTS.find(row => row.id === id)!
    const visual = asVisualId(event.visualId)!
    assert.equal(resultArt(visual, id, event.outcomes[0].text), visual)
    for (const outcome of event.outcomes.slice(1)) {
      assert.equal(resultArt(visual, id, outcome.text), 'match')
    }
    assert.equal(resultArt(visual, id), 'match')
  }
  assert.equal(resultArt('transfer', 'B001'), 'media')
  assert.equal(resultArt('transfer', 'B002'), 'media')
  assert.equal(spinCardArt({ kind: 'contract', rarity: 'R', headline: '契約に届かず', body: '' }), 'match')
})

test('the six moment illustrations preserve confirmed outcomes and regular alternatives', () => {
  for (const path of Object.values(MOMENT_ART)) {
    const file = readFileSync(new URL(`../public${path}`, import.meta.url))
    assert.equal(file.toString('ascii', 8, 12), 'WEBP')
  }
  const run = simulateResult(2, 'balancedMadrid')
  const debut = run.career.seasons.find(row => row.clubId === MADRID_ID && row.appearances > 0)!
  assert.ok(madridDebut(debut, run.career.seasons))
  assert.ok(!madridDebut({ ...debut, appearances: 0 }, run.career.seasons))
  assert.ok(!madridDebut({ ...debut, age: debut.age + 1 }, run.career.seasons))

  const won = { ...debut, eligible: ['europe' as const], honors: ['europe' as const], competitions: undefined }
  const event = OFFICIAL_EVENTS.find(row => row.id === 'C008')!
  const card = { kind: 'event' as const, headline: event.headline, eventId: event.id, rarity: event.rarity, body: event.outcomes[0].text }
  assert.equal(momentArt(card, won), MOMENT_ART.remontada)
  assert.equal(momentArt({ ...card, body: event.outcomes[1].text }, won), undefined)
  assert.equal(momentArt(card, { ...won, honors: [] }), undefined)
  assert.equal(momentArt({ ...card, eventId: undefined, kind: 'trophy', honor: 'europe' }, won), MOMENT_ART.europe)
  const award = { ...card, kind: 'worldPlayer' as const, eventId: undefined }
  assert.equal(momentArt(award, { ...debut, clubId: 'london-regent', honors: ['worldPlayer'] }), MOMENT_ART.award)
  assert.equal(momentArt(award, { ...debut, honors: [] }), undefined)

  const result = { ...run.result, age: debut.age, madrid: { ...run.result.madrid!, legend: true },
    reason: '体力や出場機会の変化を受け、今季限りで現役を引退した。' }
  assert.ok(legendFarewell(result, debut))
  assert.ok(!legendFarewell({ ...result, reason: '長期離脱から復帰を目指したが、現役を離れる決断をした。' }, debut))
  assert.ok(!legendFarewell({ ...result, madrid: { ...result.madrid, legend: false } }, debut))

  const previous = { ...run.career, age: won.age, seasons: [], retirement: null }
  const newest = { ...previous, seasons: [won], events: [] }
  assert.equal(completedWalkout(previous, newest, 'spin')?.kind, 'europe')
  assert.equal(completedWalkout(newest, newest, 'spin'), undefined)
  assert.equal(completedWalkout(previous, { ...newest, seasons: [{ ...won, honors: [] }] }, 'spin')?.kind, 'debut')
})

test('all 29 art files are present and the three backgrounds are WebP', () => {
  const paths = [...Object.values(EVENT_ART), ...Object.values(MOMENT_ART), ...Object.values(STAGE_BACKGROUNDS)]
  assert.equal(new Set(paths).size, 29)
  for (const path of paths) {
    const image = readFileSync(new URL(`../public${path}`, import.meta.url))
    assert.equal(image.toString('ascii', 0, 4), 'RIFF')
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  }
})

test('the regular reveal counts up and down within confirmed bounds, with OVR last', () => {
  assert.equal(GROWTH_REVEAL_TIME, 1150)
  assert.equal(revealedRating(70, 76, 0), 70)
  assert.equal(revealedRating(70, 76, .5), 73)
  assert.equal(revealedRating(76, 70, .5), 73)
  assert.equal(revealedRating(70, 70, .5), 70)
  assert.equal(revealedRating(70, 76, .74), 76)
  assert.equal(revealedRating(70, 76, .74, true), 70)
  assert.equal(revealedRating(70, 76, 1, true), 76)
})
