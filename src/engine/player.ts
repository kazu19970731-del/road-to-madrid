import { BALANCE as B } from '../data/balance.ts'
import { SKILLS, type Player, type Position, type Profile, type Skills } from '../types/game.ts'
import { ability, between, clamp, integer, interpolate, weighted, type Random } from './random.ts'

export function overall(skills: Skills, position: Position): number {
  return Math.round(SKILLS.reduce((sum, skill, index) => sum + skills[skill] * B.weights[position][index], 0) / 100)
}

export function moveOverall(player: Player, delta: number): void {
  const target = clamp(overall(player.skills, player.position) + Math.round(delta), 1, player.pot)
  let current = overall(player.skills, player.position)
  while (current !== target) {
    const step = Math.sign(target - current)
    for (const skill of SKILLS) player.skills[skill] = ability(player.skills[skill] + step)
    current = overall(player.skills, player.position)
  }
}

export function createPlayer(profile: Profile, rng: Random): Player {
  const talent = weighted(rng, B.rarities) ?? B.rarities[1]
  const growth = weighted(rng, B.growthTypes) ?? B.growthTypes[1]
  const target = integer(rng, ...talent.ovr)
  const skills = Object.fromEntries(SKILLS.map(skill => [skill, target + integer(rng, -B.starterSpread, B.starterSpread)])) as Skills
  const drawTrait = () => integer(rng, ...B.traitRange)
  const player: Player = {
    ...profile, rarity: talent.id, skills, pot: integer(rng, ...talent.pot),
    rep: integer(rng, ...B.starterRep), con: integer(rng, ...B.starterCon),
    traits: {
      growth: growth.id, injuryResistance: drawTrait(), adaptation: drawTrait(),
      starPower: drawTrait(), professionalism: drawTrait(), clutch: drawTrait(),
    },
  }
  moveOverall(player, clamp(target, B.starterOvr[0], B.starterOvr[1]) - overall(skills, profile.position))
  return player
}

interface GrowthContext {
  age: number; development: number; opportunity: number; injury: 'none' | 'minor' | 'major'
}

function growthFactors(player: Player, context: GrowthContext) {
  const G = B.growth
  const shift = B.growthTypes.find(type => type.id === player.traits.growth)?.shift ?? 0
  const adjustedAge = clamp(context.age - shift, G.earlyAge, G.lateAge)
  const [min, max] = (B.growthByAge.find(row => adjustedAge <= row.to) ?? B.growthByAge.at(-1)!).range
  const talent = B.rarities.find(row => row.id === player.rarity)?.growth ?? 0
  const loss = context.injury === 'major' ? G.majorLoss : context.injury === 'minor' ? G.minorLoss : 0
  const adjustment = talent +
    (context.development - G.neutralDevelopment) * G.developmentWeight +
    (context.opportunity - G.neutralOpportunity) * G.opportunityWeight +
    (player.traits.professionalism - G.neutralTrait) * G.professionalismWeight - loss
  return { min, max, adjustment }
}

export function ordinaryGrowth(ovr: number, delta: number): number {
  return delta > 0 ? delta * interpolate(ovr, B.growth.veteranCurve) : delta
}

export function growthOutlook(player: Player, context: Omit<GrowthContext, 'injury'>): number {
  const { min, max, adjustment } = growthFactors(player, { ...context, injury: 'none' })
  const baseline = overall(player.skills, player.position)
  return clamp(ordinaryGrowth(baseline, (min + max) / 2 + adjustment), 1 - baseline, player.pot - baseline)
}

export function grow(player: Player, context: GrowthContext, rng: Random): void {
  const { min, max, adjustment } = growthFactors(player, context)
  const delta = ordinaryGrowth(overall(player.skills, player.position), between(rng, min, max) + adjustment)
  if (delta <= 0) {
    moveOverall(player, delta)
    return
  }
  const whole = Math.floor(delta)
  const fraction = delta - whole
  moveOverall(player, whole + Number(fraction > 0 && rng.next() < fraction))
}
