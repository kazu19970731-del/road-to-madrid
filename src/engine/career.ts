import { BALANCE as B, STAGES } from '../data/balance.ts'
import { getClub } from '../data/clubs.ts'
import type { Career, Profile, Stage } from '../types/game.ts'
import { applySeasonEvent } from './events.ts'
import { createPlayer } from './player.ts'
import { seededRandom, type RandomFactory } from './random.ts'
import { assessRetirement, playSeason } from './season.ts'
import { academyChoices, assignClub, marketChoices, salaryFor, signFirstContract } from './transfers.ts'

export const isDecisionStage = (stage: Stage): stage is 2 | 4 | 6 => stage === 2 || stage === 4 || stage === 6

export function createCareer(profile: Profile, seed: number, id = String(seed >>> 0), factory: RandomFactory = seededRandom): Career {
  const rng = factory(seed)
  const player = createPlayer(profile, rng)
  return {
    id, seed: seed >>> 0, rngState: rng.state(), player, stage: 1, phase: 'talent', age: B.firstAge,
    clubId: null, salary: 0, academyId: null, firstContract: 'pending', choices: [], decisions: [],
    seasons: [], events: [], flags: [], modifiers: [], retirement: null, achievements: [],
  }
}

export function continueCareer(previous: Career, factory: RandomFactory = seededRandom): Career {
  if (previous.phase === 'talent') {
    return { ...previous, stage: 2, phase: 'ready', choices: academyChoices() }
  }
  if (previous.phase !== 'news') return previous
  if (previous.retirement) return { ...previous, phase: 'finished' }
  const stage = (previous.stage + 1) as Stage
  const career: Career = { ...previous, stage, phase: 'ready', choices: [] }
  if (isDecisionStage(stage)) {
    const rng = factory(career.rngState)
    career.choices = marketChoices(career, rng)
    career.rngState = rng.state()
  }
  return career
}

export function playStage(previous: Career, choiceId?: string, factory: RandomFactory = seededRandom): Career {
  if (previous.phase !== 'ready') return previous
  const decision = isDecisionStage(previous.stage)
  const choice = previous.choices.find(entry => entry.id === choiceId)
  if (decision && !choice) return previous

  const career = structuredClone(previous)
  const { stage } = career
  const rng = factory(career.rngState)
  if (choice && isDecisionStage(stage)) {
    career.decisions.push({ stage, age: career.age, choice })
    if (stage === 2) career.academyId = choice.id
    else if (choice.clubId) assignClub(career, choice.clubId, choice.salary)
  }
  career.choices = []
  for (; career.age <= STAGES[stage].to; career.age++) {
    const season = playSeason(career, rng)
    career.seasons.push(season)
    const departure = applySeasonEvent(career, season, rng)
    career.modifiers = career.modifiers.filter(effect => effect.expiresAt > career.age)
    const reason = stage === 2 ? null : assessRetirement(career, season, rng)
    if (reason) {
      career.retirement = { age: career.age, reason }
      break
    }
    if (departure) {
      const nextClub = getClub('riviera-azure')!
      assignClub(career, nextClub.id, salaryFor(career.player, nextClub))
    }
  }
  if (stage === 2) {
    signFirstContract(career, rng)
    if (career.firstContract === 'comeback') career.flags.push('comeback-contract')
  }
  career.rngState = rng.state()
  career.phase = 'news'
  return career
}
