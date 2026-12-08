import { BALANCE as B, STAGES } from '../data/balance.ts'
import { getClub } from '../data/clubs.ts'
import type { Career, Profile, Stage } from '../types/game.ts'
import { applySeasonEvent } from './events.ts'
import { earnedMilestones } from './milestones.ts'
import { createPlayer } from './player.ts'
import { seededRandom, type Random, type RandomFactory } from './random.ts'
import { assessRetirement, playSeason } from './season.ts'
import { ratingChanges, ratingSnapshot, seasonCard } from './spinResult.ts'
import { academyChoices, assignClub, marketChoices, salaryFor, signFirstContract } from './transfers.ts'

export const DECISION_AGES = [15, 22, 28] as const

function decisionStage(age: number): 2 | 4 | 6 | undefined {
  return age === 15 ? 2 : age === 22 ? 4 : age === 28 ? 6 : undefined
}

export function stageAtAge(age: number): Stage {
  return ([2, 3, 4, 5, 6, 7] as const).find(stage => age <= STAGES[stage].to) ?? 7
}

export function createCareer(profile: Profile, seed: number, id = String(seed >>> 0), factory: RandomFactory = seededRandom): Career {
  const rng = factory(seed)
  return {
    id, seed: seed >>> 0, rngState: rng.state(), player: createPlayer(profile, rng),
    stage: 1, phase: 'talent', age: B.firstAge,
    clubId: null, salary: 0, academyId: null, firstContract: 'pending', choices: [], decisions: [],
    seasons: [], events: [], flags: [], modifiers: [], retirement: null, achievements: [],
  }
}

/** Prepare this age's decision, reusing any already-drawn offers. */
function prepareAge(career: Career, rng: Random): Career {
  const stage = stageAtAge(career.age)
  const pending = decisionStage(career.age) !== undefined && !career.decisions.some(row => row.age === career.age)
  const next: Career = { ...career, stage, phase: pending ? 'decision' : 'ready', choices: [] }
  if (pending) next.choices = career.choices.length ? career.choices
    : next.age === B.firstAge ? academyChoices() : marketChoices(next, rng)
  next.rngState = rng.state()
  return next
}

export function startCareer(career: Career): Career {
  return career.phase === 'talent' ? prepareAge(career, seededRandom(career.rngState)) : career
}

/** Convert a validated stage-era save at its next unplayed age. */
export function resumeLegacy(career: Omit<Career, 'phase'> & { phase: 'talent' | 'ready' | 'news' | 'finished' }): Career {
  if (career.retirement) return { ...career, phase: 'finished' }
  if (career.phase === 'talent') return { ...career, phase: 'talent' }
  return prepareAge({ ...career, phase: 'ready' }, seededRandom(career.rngState))
}

export function chooseCareer(career: Career, id: string): Career {
  const stage = decisionStage(career.age)
  if (career.phase !== 'decision' || stage === undefined) return career
  const choice = career.choices.find(entry => entry.id === id)
  if (!choice) return career
  const next: Career = {
    ...career, phase: 'ready', choices: [],
    decisions: [...career.decisions, { stage, age: career.age, choice }],
  }
  if (stage === 2) next.academyId = choice.id
  else if (choice.clubId) assignClub(next, choice.clubId, choice.salary)
  return next
}

export function spinSeason(previous: Career, expectedAge = previous.age, factory: RandomFactory = seededRandom): Career {
  if (previous.phase !== 'ready' || previous.age !== expectedAge || previous.retirement ||
      (previous.seasons.at(-1)?.age ?? B.firstAge - 1) !== expectedAge - 1) return previous
  const { age, stage } = previous
  const career: Career = {
    ...previous,
    player: { ...previous.player, skills: { ...previous.player.skills } },
    seasons: [...previous.seasons], events: [...previous.events], modifiers: [...previous.modifiers],
    flags: [...previous.flags],
  }
  const rng = factory(career.rngState)
  const before = ratingSnapshot(career.player)
  const season = playSeason(career, rng)
  career.seasons.push(season)
  const beforeEvent = ratingSnapshot(career.player)
  const departure = applySeasonEvent(career, season, rng)
  const after = ratingSnapshot(career.player)

  const reason = stage === 2 ? null : assessRetirement(career, season, rng)
  if (reason) career.retirement = { age, reason }
  else {
    if (departure) {
      const nextClub = getClub('riviera-azure')!
      assignClub(career, nextClub.id, salaryFor(career.player, nextClub))
    }
    career.age++
    if (age === STAGES[2].to) {
      signFirstContract(career, rng)
      if (career.firstContract === 'comeback') career.flags.push('comeback-contract')
    }
  }

  const previousMilestones = earnedMilestones(previous)
  season.spin = {
    card: seasonCard(career, season), before, after, eventChanges: ratingChanges(beforeEvent, after),
    milestones: earnedMilestones(career).filter(id => !previousMilestones.includes(id)),
  }
  if (career.retirement) return { ...career, phase: 'finished', rngState: rng.state() }
  return prepareAge(career, rng)
}
