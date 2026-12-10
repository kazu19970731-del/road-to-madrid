import { canEnter, HONOR_NAMES } from '../data/competitions.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { BALANCE as B, STAGES } from '../data/balance.ts'
import { ACADEMIES, getClub, MADRID_ID, NATIONALITIES } from '../data/clubs.ts'
import { LEGACY_EVENTS, getEvent } from '../data/events.ts'
import { OFFICIAL_EVENTS, getOfficialEvent } from '../data/officialEvents.ts'
import { DECISION_AGES, resumeLegacy, stageAtAge } from '../engine/career.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { ordinaryCard } from '../engine/spinResult.ts'
import { careerHighlights } from '../engine/highlights.ts'
import { careerNews } from '../engine/editorial.ts'
import { earnedMilestones } from '../engine/milestones.ts'
import { overall } from '../engine/player.ts'
import { makeResult } from '../engine/result.ts'
import { CAREER_RANKS, COMPETITIONS, POSITIONS, RATING_KEYS, SKILLS, SPIN_KINDS, type Career, type CareerHighlight, type CareerHistory, type CareerResult, type CareerStory, type Choice, type Season, type SpinResult, type Stage } from '../types/game.ts'

export const SAVE_KEY = 'road-to-madrid.save'
const VERSION = 2
type LegacyCareer = Parameters<typeof resumeLegacy>[0]
const achievementIds = new Set<string>(ACHIEVEMENTS.map(row => row.id))
const eventIds = new Set<string>([...LEGACY_EVENTS, ...OFFICIAL_EVENTS].map(row => row.id))
const age = (value: unknown) => whole(value, B.firstAge, B.maxAge)

export interface SaveData {
  version: number
  active: Career | null
  completed: CareerResult[]
  unlocked: string[]
  earnedInActive: string[]
  best: { ovr: number; appearances: number; score: number }
}
export const newSave = (): SaveData => ({
  version: VERSION, active: null, completed: [], unlocked: [], earnedInActive: [], best: { ovr: 0, appearances: 0, score: 0 },
})

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
function number(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
}
function whole(value: unknown, min: number, max: number): value is number {
  return number(value, min, max) && Number.isInteger(value)
}
function text(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0
}
function oneOf(values: readonly unknown[], value: unknown): boolean {
  return values.includes(value)
}
function clubId(value: unknown): boolean {
  return value === null || (text(value) && Boolean(getClub(value)))
}
function knownHonor(value: unknown): boolean {
  return typeof value === 'string' && Object.hasOwn(HONOR_NAMES, value)
}
function firstContract(value: unknown): boolean {
  return oneOf(['pending', 'direct', 'comeback', 'none'], value)
}
function profile(value: unknown): boolean {
  return object(value) && text(value.name) && value.name.length <= 24 &&
    oneOf(NATIONALITIES, value.nationality) && oneOf(POSITIONS, value.position)
}
function choice(value: unknown): value is Choice {
  return object(value) && text(value.id) && text(value.name) && text(value.description) && clubId(value.clubId) &&
    number(value.development, 0, 100) && number(value.opportunity, 0, 100) && number(value.prestige, 0, 100) &&
    number(value.salary, 0, 1000)
}
function numericKeys(value: unknown, keys: readonly string[], min: number, max: number) {
  return object(value) && keys.every(key => whole(value[key], min, max))
}
function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(text)
}

function validSpin(value: unknown): value is SpinResult {
  return object(value) && object(value.card) && oneOf(SPIN_KINDS, value.card.kind) &&
    text(value.card.headline) && text(value.card.body) && (value.card.eventId === undefined || text(value.card.eventId)) &&
    (value.card.visualId === undefined || text(value.card.visualId)) && (value.card.animationId === undefined || text(value.card.animationId)) && (value.card.honor === undefined || knownHonor(value.card.honor)) && B.rarities.some(row => row.id === (value.card as Record<string, unknown>).rarity) &&
    numericKeys(value.before, RATING_KEYS, 1, 99) && numericKeys(value.after, RATING_KEYS, 1, 99) &&
    object(value.eventChanges) && Object.entries(value.eventChanges).every(([key, delta]) =>
      oneOf(RATING_KEYS, key) && whole(delta, -98, 98)) && strings(value.milestones)
}

function validSeason(value: unknown, index: number): boolean {
  if (!object(value)) return false
  if (value.spin !== undefined) {
    if (!validSpin(value.spin)) return false
    const { before, after } = value.spin
    if (before.OVR !== value.ovrStart || after.OVR !== value.ovr || after.POT !== value.pot || after.CON !== value.condition) return false
  }
  const stage = value.stage as Stage
  return (value.balanceVersion === undefined || whole(value.balanceVersion, 1, 100)) &&
    age(value.age) && value.age === B.firstAge + index && whole(stage, 2, 7) &&
    value.age > (stage === 2 ? B.firstAge - 1 : STAGES[(stage - 1) as Stage].to) && value.age <= STAGES[stage].to &&
    clubId(value.clubId) && number(value.salary, 0, 1000) &&
    numericKeys(value, ['ovrStart', 'ovr', 'pot', 'rating', 'condition'], 1, 99) &&
    Number(value.ovr) <= Number(value.pot) &&
    numericKeys(value, ['appearances', 'goals', 'assists', 'cleanSheets', 'saves', 'clubRating'], 0, 999) &&
    Array.isArray(value.eligible) && value.eligible.every(knownHonor) &&
    Array.isArray(value.honors) && value.honors.every(knownHonor) &&
    typeof value.international === 'boolean' && oneOf(['none', 'minor', 'major'], value.injury) &&
    (value.competitions === undefined || (object(value.competitions) &&
      Object.entries(value.competitions).every(([key, row]) =>
        oneOf(COMPETITIONS, key) && object(row) && typeof row.entered === 'boolean' &&
        typeof row.won === 'boolean' && typeof row.contributed === 'boolean' &&
        whole(row.appearances, 0, Number(value.appearances)) &&
        (row.entered || (!row.won && !row.contributed && row.appearances === 0)))))
}
function activeCareer(value: unknown, legacy: boolean): value is Career | LegacyCareer {
  if (!object(value) || !text(value.id) || !age(value.age) || !whole(value.stage, 1, 7) ||
    !whole(value.rngState, 0, 0xffffffff) || !whole(value.seed, 0, 0xffffffff) ||
    !clubId(value.clubId) || !number(value.salary, 0, 1000) || !firstContract(value.firstContract)) return false
  const stage = value.stage as Stage
  const phase = value.phase
  const phases = legacy ? ['ready', 'news', 'finished'] : ['ready', 'decision', 'finished']
  if (phase === 'talent' ? stage !== 1 : stage === 1 || !oneOf(phases, phase)) return false
  if (value.academyId !== null && !ACADEMIES.some(row => row.id === value.academyId)) return false
  if (!object(value.player)) return false
  const { player } = value
  if (!profile(player) || !B.rarities.some(row => row.id === player.rarity) ||
    !numericKeys(player, ['pot', 'rep', 'con'], 1, 99) || !numericKeys(player.skills, SKILLS, 1, 99) ||
    !object(player.traits) || !B.growthTypes.some(row => row.id === (player.traits as Record<string, unknown>).growth) ||
    !numericKeys(player.traits, ['injuryResistance', 'adaptation', 'starPower', 'professionalism', 'clutch'], 1, 99)) return false
  const restoredPlayer = player as unknown as Career['player']
  if (overall(restoredPlayer.skills, restoredPlayer.position) > restoredPlayer.pot) return false
  if (!Array.isArray(value.seasons) || !value.seasons.every(validSeason)) return false
  if (!Array.isArray(value.choices) || !value.choices.every(choice)) return false
  if (!Array.isArray(value.decisions) || !value.decisions.every(row => object(row) &&
    oneOf([2, 4, 6], row.stage) && age(row.age) && oneOf(DECISION_AGES, row.age) && choice(row.choice))) return false
  if (phase === 'ready' || phase === 'decision' || (phase === 'news' && !value.retirement)) {
    if (value.age !== B.firstAge + value.seasons.length) return false
    if (!legacy) {
      const pending = oneOf(DECISION_AGES, value.age) &&
        !value.decisions.some(row => row.age === value.age)
      if (stage !== stageAtAge(value.age) || (phase === 'decision') !== pending ||
        (phase === 'decision' ? value.choices.length === 0 : value.choices.length > 0)) return false
    }
  }
  if (!Array.isArray(value.events) || !value.events.every(row => object(row) && text(row.id) &&
    eventIds.has(row.id) && text(row.headline) && text(row.body) && oneOf(['article', 'flash'], row.format) &&
    age(row.age) && whole(row.stage, 2, 7) && clubId(row.clubId) && whole(row.branch, 0, 100) &&
    (row.outcomeId === undefined || getOfficialEvent(row.id)?.outcomes.some(branch => branch.id === row.outcomeId)))) return false
  if (!Array.isArray(value.modifiers) || !value.modifiers.every(row => object(row) &&
    oneOf(['event', 'transfer', 'injury'], row.target) && number(row.points, -100, 100) &&
    whole(row.startsAt, B.firstAge, 100) && whole(row.expiresAt, row.startsAt, 100))) return false
  if (value.retirement !== null && (!object(value.retirement) || !age(value.retirement.age) ||
    !text(value.retirement.reason) || ((phase !== 'news' || !legacy) && phase !== 'finished'))) return false
  if ((!value.retirement && phase === 'finished') ||
      (phase === 'news' && !value.retirement && (stage === 7 || value.age !== STAGES[stage].to + 1))) return false
  return strings(value.flags) && strings(value.achievements)
}

function completedResult(value: unknown): value is CareerResult {
  if (!object(value) || !text(value.id) || !age(value.age) || !text(value.reason) || !text(value.title) ||
    !profile(value.profile) || !oneOf(CAREER_RANKS, value.rank) ||
    (value.balanceVersion !== undefined && !whole(value.balanceVersion, 1, 100)) ||
    !whole(value.score, 0, 100) || !whole(value.bestOvr, 1, 99) || !number(value.earnings, 0, 10000) ||
    !firstContract(value.firstContract) || !strings(value.newAchievements)) return false
  if (!numericKeys(value.stats, ['seasons', 'appearances', 'goals', 'assists', 'cleanSheets', 'saves', 'internationals'], 0, 100000) ||
    !numericKeys(value.honors, Object.keys(HONOR_NAMES), 0, 28)) return false
  if (!Array.isArray(value.clubs) || !value.clubs.every(row => object(row) && text(row.clubId) &&
    clubId(row.clubId) && age(row.from) && age(row.to) && row.from <= row.to)) return false
  const madrid = value.madrid
  return madrid === null || (object(madrid) && text(madrid.role) && typeof madrid.legend === 'boolean' &&
    number(madrid.rating, 0, 99) && numericKeys(madrid, ['seasons', 'appearances', 'europe', 'awards'], 0, 2000))
}

function validStory(value: unknown): value is CareerStory {
  return object(value) && text(value.id) && text(value.headline) && text(value.feature) &&
    Array.isArray(value.turningPoints) && value.turningPoints.length <= 3 &&
    value.turningPoints.every(point => object(point) && age(point.age) && text(point.headline) && text(point.detail))
}

function validHighlights(value: unknown): value is CareerHighlight[] {
  return Array.isArray(value) && value.length <= 5 && value.every(row => object(row) &&
    text(row.id) && age(row.age) && clubId(row.clubId) && B.rarities.some(candidate => candidate.id === row.rarity) &&
    text(row.headline) && text(row.summary) && text(row.detail) && text(row.visualId) &&
    (row.eventId === undefined || text(row.eventId)))
}

function validHistory(value: unknown): value is CareerHistory {
  return object(value) && Array.isArray(value.seasons) && value.seasons.every(validSeason) &&
    Array.isArray(value.news) && value.news.every(row => object(row) &&
      age(row.age) && text(row.headline) && text(row.body))
}

export function archiveHistory(career: Career): CareerHistory {
  const articles = ([2, 3, 4, 5, 6, 7] as const).flatMap(stage => careerNews(career, stage, Infinity))
  const supplement = career.events.filter(event => !articles.some(article =>
    article.age === event.age && article.id === `event-${event.id}`))
  return { seasons: career.seasons, news: [...articles, ...supplement]
    .map(({ age, headline, body }) => ({ age, headline, body })).sort((a, b) => b.age - a.age) }
}

function repairSeason(season: Season): boolean {
  const club = getClub(season.clubId)
  const eligible = [...new Set(season.eligible)].filter(id => club && canEnter(club, id))
  const honors = seasonHonors(season)
  let repaired = honors.length !== season.honors.length || eligible.length !== season.eligible.length
  season.honors = honors
  season.eligible = eligible
  if (season.competitions) {
    for (const id of COMPETITIONS) {
      if (season.competitions[id] && !eligible.includes(id)) {
        delete season.competitions[id]
        repaired = true
      }
    }
  }
  if (season.spin) {
    const { card } = season.spin
    const mentionsEurope = !card.eventId && /欧州(?:クラウンリーグ|チャンピオン杯)|90分＋3分の奇跡/.test(card.headline + card.body)
    if ((card.honor && !honors.includes(card.honor)) || (mentionsEurope && !honors.includes('europe')) ||
        (card.kind === 'trophy' && !honors.some(id => id !== 'worldPlayer'))) {
      season.spin.card = ordinaryCard(season)
      season.spin.eventChanges = {}
      season.spin.milestones = season.spin.milestones.filter(id => id !== 'europe')
      repaired = true
    }
  }
  return repaired
}

function repairArchive(record: CareerResult): boolean {
  if (!record.history) return false
  const invalidEurope = new Set(record.history.seasons.filter(season =>
    season.honors.includes('europe') && !seasonHonors(season).includes('europe')).map(season => season.age))
  const repairs = record.history.seasons.map(repairSeason)
  if (!repairs.some(Boolean)) return false
  record.history.news = record.history.news.filter(article => !invalidEurope.has(article.age) ||
    !/欧州|90分＋3分の奇跡/.test(article.headline + article.body))
  for (const id of [...COMPETITIONS, 'worldPlayer'] as const) {
    record.honors[id] = record.history.seasons.filter(season => season.honors.includes(id)).length
  }
  if (record.madrid) {
    const seasons = record.history.seasons.filter(season => season.clubId === MADRID_ID)
    record.madrid.europe = seasons.filter(season => season.honors.includes('europe')).length
  }
  return true
}

function repairActive(career: Career): boolean {
  const repairs = career.seasons.map(repairSeason)
  const events = career.events.filter(event => {
    const season = career.seasons.find(row => row.age === event.age && row.clubId === event.clubId)
    const guard = getOfficialEvent(event.id)?.conditions.guard
    const honor = getEvent(event.id)?.conditions.honor ?? (guard?.startsWith('europeWon') ? 'europe' : undefined)
    return season && (!honor || season.honors.includes(honor))
  })
  const repaired = repairs.some(Boolean) || events.length !== career.events.length
  career.events = events
  return repaired
}

function bestWith(best: SaveData['best'], result: CareerResult): SaveData['best'] {
  return { ovr: Math.max(best.ovr, result.bestOvr), appearances: Math.max(best.appearances, result.stats.appearances),
    score: Math.max(best.score, result.score) }
}

export function updateCareer(data: SaveData, active: Career): SaveData {
  const previousUnlocks = data.active?.id === active.id ? data.earnedInActive : []
  const earnedInActive = [...previousUnlocks, ...earnedMilestones(active).filter(id => achievementIds.has(id) && !data.unlocked.includes(id))]
  const unlocked = [...new Set([...data.unlocked, ...earnedInActive])]
  if (active.phase !== 'finished' || data.completed.some(record => record.id === active.id)) {
    return { ...data, active, earnedInActive, unlocked }
  }
  const result = makeResult(active, unlocked.filter(id => !earnedInActive.includes(id)))
  result.history = archiveHistory(active)
  result.highlights = careerHighlights(active, result)
  return {
    ...data, active, earnedInActive, completed: [result, ...data.completed],
    unlocked: [...new Set([...unlocked, ...result.newAchievements])],
    best: bestWith(data.best, result),
  }
}

export function loadSave(raw: string | null): { data: SaveData; recovered: boolean } {
  const empty = newSave()
  if (raw === null) return { data: empty, recovered: false }
  try {
    const value: unknown = JSON.parse(raw)
    if (!object(value)) return { data: empty, recovered: true }
    const records = Array.isArray(value.completed) ? value.completed.filter(completedResult) : []
    let recoveredStory = false
    for (const record of records) {
      if (record.highlights !== undefined && !validHighlights(record.highlights)) {
        delete record.highlights
        recoveredStory = true
      }
      if (record.story !== undefined && !validStory(record.story)) {
        delete record.story
        recoveredStory = true
      }
      if (record.history !== undefined && !validHistory(record.history)) {
        delete record.history
        recoveredStory = true
      } else if (repairArchive(record)) {
        delete record.highlights
        recoveredStory = true
      }
    }
    const completed = [...new Map(records.map(record => [record.id, record])).values()]
    const legacy = value.version === 1
    const knownVersion = legacy || value.version === VERSION
    const savedActive = knownVersion && activeCareer(value.active, legacy) ? value.active : null
    const active = savedActive ? legacy ? resumeLegacy(savedActive as LegacyCareer) : savedActive as Career : null
    const repairedActive = active ? repairActive(active) : false
    const unlocked = [...new Set([
      ...(Array.isArray(value.unlocked) ? value.unlocked.filter(text) : []),
      ...completed.flatMap(record => record.newAchievements),
    ].filter(id => achievementIds.has(id)))]
    const earnedInActive = active && strings(value.earnedInActive)
      ? value.earnedInActive.filter(id => unlocked.includes(id)) : []
    const data: SaveData = { ...empty, active, completed, unlocked, earnedInActive, best: completed.reduce(bestWith, empty.best) }
    if (legacy && active?.phase === 'finished') {
      const previous = completed.find(record => record.id === active.id)
      if (previous && !previous.history) previous.history = archiveHistory(active)
    }
    const recovered = !knownVersion || recoveredStory || repairedActive || (value.active !== null && active === null) ||
      !Array.isArray(value.completed) || completed.length !== value.completed.length || !strings(value.unlocked)
    return { data: active && (legacy || active.phase === 'finished') ? updateCareer(data, active) : data, recovered }
  } catch {
    return { data: empty, recovered: true }
  }
}
