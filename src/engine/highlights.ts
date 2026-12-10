import { ACHIEVEMENTS } from '../data/achievements.ts'
import { clubName, MADRID_ID } from '../data/clubs.ts'
import { honorName } from '../data/competitions.ts'
import { OFFICIAL_EVENTS, getOfficialEvent, type OfficialEvent } from '../data/officialEvents.ts'
import type { Career, CareerHighlight, CareerResult, EventRecord, Position, Season } from '../types/game.ts'
import { seasonHonors } from './competitions.ts'
import { comebackSeasons } from './editorial.ts'

const rarityPriority = { N: 0, R: 1, SR: 2, SSR: 3, UR: 4 }
type Candidate = CareerHighlight & { importance: number; group: string }
type RecordedEvent = Pick<EventRecord, 'id' | 'headline' | 'body' | 'age' | 'clubId' | 'rarity' | 'outcomeId' | 'branch'>
const visibleNames = new Map(ACHIEVEMENTS.filter(row => !('secret' in row)).map(row => [row.id, row.name]))

function performanceLine(season: Season, position: Position) {
  if (!season.clubId) return `総合能力 ${season.ovrStart} → ${season.ovr}`
  if (position === 'GK') return `${season.appearances}試合 · ${season.saves}セーブ · 無失点 ${season.cleanSheets}試合`
  if (position === 'CB' || position === 'SB') return `${season.appearances}試合 · 無失点 ${season.cleanSheets}試合 · ${season.assists}アシスト`
  return `${season.appearances}試合 · ${season.goals}得点 · ${season.assists}アシスト`
}

function eventGroup(event: OfficialEvent, season: Season, retired: boolean): string {
  if (event.id === 'B005') return 'madrid'
  if (event.id === 'B009') return 'honor-worldPlayer'
  if (event.id === 'A024') return 'international'
  if (event.conditions.guard === 'newClub' || event.id === 'B003') return `transfer-${season.age}`
  const guard = event.conditions.guard
  if (guard?.startsWith('europeWon') || guard === 'threepeat' || guard === 'sixEurope' || guard === 'underdogEuropeWon') {
    return 'honor-europe'
  }
  if (guard === 'underdogLeagueWon') return `honor-league-${honorName('league', season.clubId)}`
  if (guard === 'clubTitleWon') {
    const title = seasonHonors(season).find(honor => honor !== 'worldPlayer')
    if (title) return title === 'europe' ? 'honor-europe' : `honor-${title}-${honorName(title, season.clubId)}`
  }
  if (retired || event.trigger === 'retirement') return 'retirement'
  if (guard === 'majorInjury' || guard === 'injured') return `injury-${season.age}`
  if (guard === 'afterA001') return `recovery-${season.age}`
  return event.id
}

function select(candidates: Candidate[]): CareerHighlight[] {
  const compare = (a: Candidate, b: Candidate) => rarityPriority[b.rarity] - rarityPriority[a.rarity] ||
    b.importance - a.importance || b.age - a.age || a.id.localeCompare(b.id)
  const unique = new Map<string, Candidate>()
  const eventIds = new Set<string>()
  for (const row of candidates.sort(compare)) {
    if (unique.has(row.group) || (row.eventId && eventIds.has(row.eventId))) continue
    unique.set(row.group, row)
    if (row.eventId) eventIds.add(row.eventId)
  }
  const ranked = [...unique.values()]
  const chosen = ranked.slice(0, 5)
  const phase = (age: number) => age < 22 ? 0 : age < 31 ? 1 : 2
  for (const era of [2, 1, 0]) {
    if (chosen.length < 3 || chosen.some(row => phase(row.age) === era)) continue
    const weakest = chosen.at(-1)!
    const replacement = ranked.find(row => phase(row.age) === era && row.importance >= 40 &&
      rarityPriority[row.rarity] >= rarityPriority[weakest.rarity] - 1)
    if (!replacement) continue
    for (let i = chosen.length - 1; i > 0; i--) {
      if (chosen.filter(row => phase(row.age) === phase(chosen[i].age)).length > 1) {
        chosen[i] = replacement
        break
      }
    }
  }
  return chosen.sort(compare).map(({ group: _group, importance: _importance, ...row }) => row)
}

function fromRecords(seasons: readonly Season[], events: readonly RecordedEvent[], result: CareerResult,
  comebacks: readonly { injury: Season; returnSeason: Season }[] = []): CareerHighlight[] {
  if (!seasons.length) return []
  const { position } = result.profile
  const candidates: Candidate[] = []
  const byAge = new Map(seasons.map(season => [season.age, season]))
  const pro = seasons.filter(season => season.clubId)
  const add = (season: Season, row: Omit<Candidate, 'age' | 'clubId' | 'detail'> & { detail?: string }) => {
    candidates.push({ ...row, age: season.age, clubId: season.clubId, detail: row.detail ?? performanceLine(season, position) })
  }
  for (const record of events) {
    const event = getOfficialEvent(record.id)
    const season = byAge.get(record.age)
    if (!season || record.clubId !== season.clubId) continue
    const outcome = event && (record.outcomeId
      ? event.outcomes.find(row => row.id === record.outcomeId) : event.outcomes[record.branch])
    if (!event || !outcome) continue
    const group = eventGroup(event, season, outcome.effects.retire === true)
    const achievements = (outcome.effects.achievements ?? []).map(id => visibleNames.get(id)).filter(Boolean).join('・')
    const effect = season.spin?.eventChanges.OVR
    const importance = event.guaranteed ? 100 : (achievements ? 53 : 34) + Math.abs(effect ?? 0) * 2
    add(season, { id: `event-${event.id}-${season.age}`, group, importance, eventId: event.id,
      visualId: event.visualId, rarity: record.rarity, headline: record.headline, summary: outcome.text,
      detail: achievements ? `実績 · ${achievements}` : performanceLine(season, position) })
  }

  const first = pro[0]
  if (first) add(first, { id: 'contract', group: 'contract', importance: 42, visualId: 'transfer', rarity: 'R',
    headline: result.firstContract === 'comeback' ? '下部リーグから再出発' : 'プロの第一歩',
    summary: `${clubName(first.clubId)}でプロキャリアが始まった。` })
  for (const [index, season] of pro.entries()) {
    const previous = pro[index - 1]
    if (season.clubId === MADRID_ID && !pro.slice(0, index).some(row => row.clubId === MADRID_ID)) {
      add(season, { id: `move-${season.age}`, group: 'madrid', rarity: 'UR', importance: 93,
        visualId: 'madrid', headline: 'マドリード加入', summary: `${clubName(season.clubId)}で初年度を迎えた。` })
    } else if (previous && previous.clubId !== season.clubId) {
      add(season, { id: `move-${season.age}`, group: `transfer-${season.age}`, rarity: 'R', importance: 40,
        visualId: 'transfer', headline: '新天地へ', summary: `${clubName(previous.clubId)}から移籍した。` })
    }
    for (const honor of seasonHonors(season)) {
      const label = honorName(honor, season.clubId)
      const repeated = pro.filter(row => seasonHonors(row).includes(honor) && honorName(honor, row.clubId) === label).length
      const rarity = ({ worldPlayer: 'UR', europe: 'SSR', league: 'SR', cup: 'R' } as const)[honor]
      const major = honor === 'europe' || honor === 'worldPlayer'
      const group = major ? `honor-${honor}` : `honor-${honor}-${label}`
      add(season, { id: `${group}-${season.age}`, group, rarity, importance: major ? 90 : 52,
        visualId: honor === 'worldPlayer' ? 'award' : 'trophy',
        headline: `${label}${honor === 'worldPlayer' ? '受賞' : '優勝'}`,
        summary: repeated > 1 ? `キャリア通算${repeated}回。${season.age}歳のシーズンにも獲得した。` : 'この年に獲得した。' })
    }
    if (season.injury === 'major') add(season, { id: `injury-${season.age}`, group: `injury-${season.age}`,
      rarity: 'R', importance: 33, visualId: 'injury', headline: '大きな怪我で離脱', summary: 'シーズン中の負傷で長期離脱した。' })
  }
  const called = pro.find(season => season.international)
  if (called) add(called, { id: 'international', group: 'international', importance: 57,
    rarity: 'SR', visualId: 'national', headline: '母国代表に初選出',
    summary: `キャリア全体で${result.stats.internationals}シーズン、代表に選出された。` })

  const recordMetric = (season: Season) => position === 'GK' ? season.saves
    : position === 'CB' ? season.cleanSheets : position === 'CF' || position === 'WG' ? season.goals : season.assists
  const bestSeason = [...pro].sort((a, b) => recordMetric(b) - recordMetric(a) || b.rating - a.rating)[0]
  if (bestSeason?.appearances && recordMetric(bestSeason) > 0) {
    const headline = position === 'GK' ? '自己最多セーブ' : position === 'CB' ? '無失点の自己記録'
      : position === 'CF' || position === 'WG' ? '自己最多得点' : '自己最多アシスト'
    add(bestSeason, { id: 'performance', group: 'performance', importance: 48,
      rarity: bestSeason.goals >= 50 ? 'SSR' : 'R', visualId: 'match', headline,
      summary: 'シーズンを通じて、キャリアで最も多い数を記録した。' })
  }
  const peak = seasons.find(season => Math.max(season.ovrStart, season.ovr) === result.bestOvr)
  if (peak) add(peak, { id: 'peak', group: 'peak', importance: 25, rarity: 'N', visualId: 'growth',
    headline: '最高総合能力を記録', summary: `キャリア最高の総合能力 ${result.bestOvr} に到達した。` })
  for (const { injury, returnSeason } of comebacks) add(returnSeason, {
    id: `recovery-${returnSeason.age}`, group: `recovery-${returnSeason.age}`, importance: 48,
    rarity: 'SR', visualId: 'comeback', headline: '長期離脱からの復活', summary: `${injury.age}歳での負傷を経て、出場を取り戻した。`,
  })
  const last = seasons.at(-1)!
  const farewell = events.some(row => row.age === result.age && getOfficialEvent(row.id)?.trigger === 'retirement')
  if (!farewell) candidates.push({ id: 'retirement', group: 'retirement', rarity: 'R', importance: 50, visualId: 'retirement',
    age: result.age, clubId: last.clubId, headline: result.firstContract === 'none' ? 'プロへの挑戦に区切り' : '現役生活に幕',
    summary: result.reason, detail: last.clubId ? performanceLine(last, position) : `最高総合能力 ${result.bestOvr}` })
  return select(candidates)
}

export function careerHighlights(career: Career, result: CareerResult): CareerHighlight[] {
  return fromRecords(career.seasons, career.events, result, comebackSeasons(career))
}

export function savedHighlights(result: CareerResult): CareerHighlight[] {
  if (result.highlights) return result.highlights
  if (!result.history) return []
  const events: RecordedEvent[] = []
  for (const article of result.history.news) {
    const season = result.history.seasons.find(row => row.age === article.age)
    const event = OFFICIAL_EVENTS.find(row => row.headline === article.headline)
    if (!event || !season) continue
    const matches = event.outcomes.filter(row => article.body.includes(row.text))
    if (matches.length !== 1) continue
    const branch = event.outcomes.indexOf(matches[0])
    events.push({ ...article, clubId: season.clubId, id: event.id, rarity: event.rarity, branch, outcomeId: matches[0].id })
  }
  for (const season of result.history.seasons) {
    const card = season.spin?.card
    const event = card?.eventId && getOfficialEvent(card.eventId)
    if (!card || !event || events.some(row => row.age === season.age && row.id === event.id)) continue
    const branch = event.outcomes.findIndex(row => row.text === card.body)
    if (branch >= 0) events.push({ ...card, id: event.id, age: season.age, clubId: season.clubId, branch, outcomeId: event.outcomes[branch].id })
  }
  return fromRecords(result.history.seasons, events, result)
}
