import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BALANCE as B } from '../src/data/balance.ts'
import { MADRID_ID, getClub } from '../src/data/clubs.ts'
import { careerNews, choiceBrief, decisionBrief } from '../src/engine/editorial.ts'
import { chooseCareer, createCareer, spinSeason, startCareer } from '../src/engine/career.ts'
import { careerOpportunity } from '../src/engine/transfers.ts'
import { loadSave, newSave, updateCareer } from '../src/storage/save.ts'
import { simulateResult } from '../scripts/model.ts'

test('choice context and growth forecast follow the same career and offered role', () => {
  let career = startCareer(createCareer({ name: '試験選手', nationality: '日本', position: 'CB' }, 30))
  assert.match(decisionBrief(career), /試験選手.*15歳/)
  for (const choice of career.choices) {
    const brief = choiceBrief(career, choice)
    assert.ok(brief.promise && brief.risk && Number.isFinite(brief.growth))
  }
  career = chooseCareer(career, 'local')
  while (career.age < 22) career = spinSeason(career)
  const offer = career.choices[0]
  assert.match(decisionBrief(career), /地元アカデミー/)
  assert.equal(offer.opportunity, careerOpportunity(career, getClub(offer.clubId)!))
  assert.equal(choiceBrief(career, offer).growth,
    choiceBrief(loadSave(JSON.stringify(updateCareer(newSave(), career))).data.active!, offer).growth)
})

test('news cites actual seasons and caps stories at three per stage', () => {
  const { career } = simulateResult(114, 'balancedMadrid')
  const before = JSON.stringify(career)
  const article = careerNews(career, 5).find(row => row.id === 'breakout-22')!
  const year = career.seasons.find(season => season.age === article.age)!
  const preceding = career.seasons.find(season => season.age === 21)!
  assert.ok(article)
  assert.equal(article.headline, 'あの移籍は間違いではなかった')
  assert.match(article.body, new RegExp(`${year.age - 22}年前.*${year.appearances}試合`))
  assert.ok(year.appearances > preceding.appearances && year.ovr > preceding.ovr)
  assert.doesNotMatch(careerNews(career, 7).map(row => row.headline).join(' '), /あの移籍は間違いではなかった/)
  const awardCareer = simulateResult(5, 'prestige').career
  const firstAward = awardCareer.seasons.find(season => season.honors.includes('worldPlayer'))!
  assert.ok(careerNews(awardCareer, firstAward.stage).some(row => row.id === 'award' && row.age === firstAward.age))
  const stripped = structuredClone(awardCareer)
  for (const season of stripped.seasons) season.honors = season.honors.filter(honor => honor !== 'worldPlayer')
  stripped.events = stripped.events.filter(event => event.id !== 'B009')
  assert.ok(careerNews(stripped, firstAward.stage).every(row => row.id !== 'award'))
  for (const stage of [2, 3, 4, 5, 6, 7] as const) {
    const articles = careerNews(career, stage)
    assert.ok(articles.length >= 1 && articles.length <= 3)
    assert.equal(new Set(articles.map(row => row.id)).size, articles.length)
  }
  assert.equal(JSON.stringify(career), before)
})

test('career outcomes distinguish invitation, acceptance and membership', () => {
  const rejected = simulateResult(2, 'minutes')
  assert.equal(rejected.madridOffer, true)
  assert.equal(rejected.madridAccepted, false)
  assert.equal(rejected.result.madrid, null)
  const accepted = simulateResult(2, 'balancedMadrid')
  assert.equal(accepted.madridOffer, true)
  assert.equal(accepted.madridAccepted, true)
  assert.ok(accepted.result.madrid)
  const first = accepted.career.seasons.find(season => season.clubId === MADRID_ID)!
  const previous = accepted.career.seasons.find(season => season.age === first.age - 1)!
  assert.ok(getClub(previous.clubId)!.tier <= 2)
  assert.equal(careerNews(accepted.career, first.stage)[0].id, 'madrid')
  assert.ok(accepted.career.seasons.some(season => season.age > first.age))
  const starter = simulateResult(270, 'minutes')
  const deal = starter.career.decisions.find(decision => decision.choice.clubId === MADRID_ID)
  assert.equal(deal?.choice.opportunity, B.madrid.starterOffer.opportunity)
  assert.ok(starter.madridAccepted && starter.result.madrid)
})

test('results derive distinct endings, with new ranks and rare low-ranked achievements', () => {
  const routes = [
    [3, 'balancedMadrid', 'one-club'], [3, 'random', 'hero'], [1, 'balancedMadrid', 'phoenix'],
    [28, 'prestige', 'nation'], [160, 'random', 'madrid-legend'],
    [9, 'balancedMadrid', 'unfinished'], [1, 'prestige', 'rise'],
    [230, 'random', 'veteran'], [4, 'random', 'wealth'], [143, 'prestige', 'world'],
    [1182, 'balancedMadrid', 'lost-talent'], [27, 'random', 'late'],
  ] as const
  for (const [seed, policy, id] of routes) {
    const { result } = simulateResult(seed, policy)
    assert.equal(result.story?.id, id, `${policy} seed ${seed}`)
    assert.ok(result.story.turningPoints.length >= 2 && result.story.turningPoints.length <= 3)
  }
  const lowRank = simulateResult(1, 'balancedMadrid').result
  assert.ok(['C', 'D'].includes(lowRank.rank) && lowRank.newAchievements.includes('phoenix'))
  const lostTalent = simulateResult(1182, 'balancedMadrid').result
  assert.equal(lostTalent.rank, 'D')
  assert.ok(lostTalent.newAchievements.includes('unfinished-talent'))
  const legend = simulateResult(160, 'random').result
  assert.ok(legend.madrid!.rating >= B.result.legendRating)
  const great = simulateResult(104, 'balancedMadrid').result
  assert.ok(['SS', 'SSS'].includes(great.rank))
})

test('existing result summaries retain historical ranks and new detailed results round-trip', () => {
  const { career, result } = simulateResult(4, 'balancedMadrid')
  const data = updateCareer(newSave(), career)
  assert.deepEqual(loadSave(JSON.stringify(data)).data, data)
  const { story, ...fields } = result
  const legacy = { ...fields, rank: 'S' }
  const old = loadSave(JSON.stringify({ ...data, completed: [legacy] }))
  assert.ok(!old.recovered)
  assert.equal(old.data.completed[0].rank, 'S')
  assert.equal(old.data.completed[0].story, undefined)
  const corrupt = loadSave(JSON.stringify({ ...data, completed: [{ ...result, story: { ...story, turningPoints: [false] } }] }))
  assert.equal(corrupt.recovered, true)
  assert.equal(corrupt.data.completed[0].story, undefined)
  assert.equal(corrupt.data.completed[0].rank, result.rank)
})
