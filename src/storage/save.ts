import { ACHIEVEMENTS } from '../data/achievements.ts'
import { BALANCE as B, STAGES } from '../data/balance.ts'
import { ACADEMIES, getClub, HONOR_NAMES, NATIONALITIES } from '../data/clubs.ts'
import { EVENTS } from '../data/events.ts'
import { isDecisionStage } from '../engine/career.ts'
import { overall } from '../engine/player.ts'
import { makeResult } from '../engine/result.ts'
import { CAREER_RANKS, POSITIONS, SKILLS, type Career, type CareerResult, type CareerStory, type Choice, type Stage } from '../types/game.ts'

export const SAVE_KEY = 'road-to-madrid.save'
const VERSION = 1
const achievementIds = new Set<string>(ACHIEVEMENTS.map(row => row.id))
const eventIds = new Set<string>(EVENTS.map(row => row.id))
const age = (value: unknown) => whole(value, B.firstAge, B.maxAge)

export interface SaveData {
  version: number
  active: Career | null
  completed: CareerResult[]
  unlocked: string[]
  best: { ovr: number; appearances: number; score: number }
}
export const newSave = (): SaveData => ({
  version: VERSION, active: null, completed: [], unlocked: [], best: { ovr: 0, appearances: 0, score: 0 },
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

function validSeason(value: unknown, index: number): boolean {
  if (!object(value)) return false
  const stage = value.stage as Stage
  return age(value.age) && value.age === B.firstAge + index && whole(stage, 2, 7) &&
    value.age > (stage === 2 ? B.firstAge - 1 : STAGES[(stage - 1) as Stage].to) && value.age <= STAGES[stage].to &&
    clubId(value.clubId) && number(value.salary, 0, 1000) &&
    numericKeys(value, ['ovrStart', 'ovr', 'pot', 'rating', 'condition'], 1, 99) &&
    Number(value.ovr) <= Number(value.pot) &&
    numericKeys(value, ['appearances', 'goals', 'assists', 'cleanSheets', 'saves', 'clubRating'], 0, 999) &&
    Array.isArray(value.eligible) && value.eligible.every(knownHonor) &&
    Array.isArray(value.honors) && value.honors.every(knownHonor) &&
    typeof value.international === 'boolean' && oneOf(['none', 'minor', 'major'], value.injury)
}
function activeCareer(value: unknown): value is Career {
  if (!object(value) || !text(value.id) || !age(value.age) || !whole(value.stage, 1, 7) ||
    !whole(value.rngState, 0, 0xffffffff) || !whole(value.seed, 0, 0xffffffff) ||
    !clubId(value.clubId) || !number(value.salary, 0, 1000) || !firstContract(value.firstContract)) return false
  const stage = value.stage as Stage
  const phase = value.phase
  if (phase === 'talent' ? stage !== 1 : stage === 1 || !oneOf(['ready', 'news', 'finished'], phase)) return false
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
  if (phase === 'ready' && (value.age !== B.firstAge + value.seasons.length ||
      value.age !== (stage === 2 ? B.firstAge : STAGES[(stage - 1) as Stage].to + 1))) return false
  if (!Array.isArray(value.choices) || !value.choices.every(choice) ||
    (phase === 'ready' && isDecisionStage(stage) && value.choices.length === 0)) return false
  if (!Array.isArray(value.decisions) || !value.decisions.every(row => object(row) &&
    oneOf([2, 4, 6], row.stage) && age(row.age) && choice(row.choice))) return false
  if (!Array.isArray(value.events) || !value.events.every(row => object(row) && text(row.id) &&
    eventIds.has(row.id) && text(row.headline) && text(row.body) && oneOf(['article', 'flash'], row.format) &&
    age(row.age) && whole(row.stage, 2, 7) && clubId(row.clubId) && whole(row.branch, 0, 100))) return false
  if (!Array.isArray(value.modifiers) || !value.modifiers.every(row => object(row) &&
    oneOf(['event', 'transfer', 'injury'], row.target) && number(row.points, -100, 100) &&
    whole(row.startsAt, B.firstAge, 100) && whole(row.expiresAt, row.startsAt, 100))) return false
  if (value.retirement !== null && (!object(value.retirement) || !age(value.retirement.age) ||
    !text(value.retirement.reason) || (phase !== 'news' && phase !== 'finished'))) return false
  if ((!value.retirement && phase === 'finished') ||
      (phase === 'news' && !value.retirement && (stage === 7 || value.age !== STAGES[stage].to + 1))) return false
  return strings(value.flags) && strings(value.achievements)
}

function completedResult(value: unknown): value is CareerResult {
  if (!object(value) || !text(value.id) || !age(value.age) || !text(value.reason) || !text(value.title) ||
    !profile(value.profile) || !oneOf(CAREER_RANKS, value.rank) ||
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

function bestWith(best: SaveData['best'], result: CareerResult): SaveData['best'] {
  return { ovr: Math.max(best.ovr, result.bestOvr), appearances: Math.max(best.appearances, result.stats.appearances),
    score: Math.max(best.score, result.score) }
}

export function updateCareer(data: SaveData, active: Career): SaveData {
  if (active.phase !== 'finished' || data.completed.some(record => record.id === active.id)) return { ...data, active }
  const result = makeResult(active, data.unlocked)
  return {
    ...data, active, completed: [result, ...data.completed],
    unlocked: [...new Set([...data.unlocked, ...result.newAchievements])],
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
      if (record.story !== undefined && !validStory(record.story)) {
        delete record.story
        recoveredStory = true
      }
    }
    const completed = [...new Map(records.map(record => [record.id, record])).values()]
    const knownVersion = value.version === VERSION
    const active = knownVersion && activeCareer(value.active) ? value.active : null
    const unlocked = [...new Set([
      ...(Array.isArray(value.unlocked) ? value.unlocked.filter(text) : []),
      ...completed.flatMap(record => record.newAchievements),
    ].filter(id => achievementIds.has(id)))]
    const data: SaveData = { ...empty, active, completed, unlocked, best: completed.reduce(bestWith, empty.best) }
    const recovered = !knownVersion || recoveredStory || (value.active !== null && active === null) ||
      !Array.isArray(value.completed) || completed.length !== value.completed.length || !strings(value.unlocked)
    return { data: active?.phase === 'finished' ? updateCareer(data, active) : data, recovered }
  } catch {
    return { data: empty, recovered: true }
  }
}
