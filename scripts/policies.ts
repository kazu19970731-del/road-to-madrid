import { MADRID_ID } from '../src/data/clubs.ts'
import { growthOutlook } from '../src/engine/player.ts'
import { sample, type Random } from '../src/engine/random.ts'
import type { Career, Choice } from '../src/types/game.ts'

export const POLICIES = ['random', 'minutes', 'prestige', 'minutesMadrid', 'prestigeMadrid', 'balancedMadrid'] as const
export type Policy = typeof POLICIES[number]

export function chooseOption(career: Career, policy: Policy, rng: Random): Choice | undefined {
  const { choices, age, player } = career
  if (policy === 'random') return sample(rng, choices)
  if (policy.endsWith('Madrid')) {
    const madrid = choices.find(choice => choice.clubId === MADRID_ID)
    if (madrid) return madrid
  }
  const value = (choice: Choice) => {
    if (policy === 'balancedMadrid') {
      const gain = growthOutlook(player, { age, development: choice.development, opportunity: choice.opportunity })
      return choice.opportunity + gain * 40
    }
    return policy === 'minutes' || policy === 'minutesMadrid' ? choice.opportunity : choice.prestige
  }
  return [...choices].sort((left, right) => value(right) - value(left))[0]
}
