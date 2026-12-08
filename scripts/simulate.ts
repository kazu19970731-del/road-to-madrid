import { POLICIES, careerIssues, simulateResult } from './model.ts'

const count = Number(process.argv[2] ?? 10000)
if (!Number.isSafeInteger(count) || count < 1) throw new Error('Enter an integer trial count per policy.')

for (const policy of POLICIES) {
  let direct = 0
  let comeback = 0
  let noContract = 0
  let madrid = 0
  let legends = 0
  let worldPlayer = 0
  let retireAge = 0
  let invalid = 0
  let aborted = 0
  const ranks = { S: 0, A: 0, B: 0, C: 0, D: 0 }
  const examples: Record<string, number> = {}

  for (let seed = 1; seed <= count; seed++) {
    try {
      const { career, result } = simulateResult(seed, policy)
      const issues = careerIssues(career, result)
      if (issues.length > 0) {
        invalid++
        if (invalid <= 3) console.error(policy, seed, issues)
        continue
      }
      ranks[result.rank]++
      retireAge += result.age
      if (result.firstContract === 'direct') direct++
      if (result.firstContract === 'comeback') { comeback++; examples.comeback ??= seed }
      if (result.firstContract === 'none') { noContract++; examples.noContract ??= seed }
      if (result.madrid) { madrid++; examples.madrid ??= seed }
      if (result.madrid?.legend) { legends++; examples.legend ??= seed }
      if (result.honors.worldPlayer) {
        worldPlayer++
        examples.worldPlayer ??= seed
        if (result.profile.position === 'GK') examples.goalkeeperAward ??= seed
      }
      if (result.age < 33 && result.firstContract !== 'none') examples.earlyRetirement ??= seed
    } catch (error) {
      aborted++
      if (aborted <= 3) console.error(policy, seed, error)
    }
  }
  console.log(JSON.stringify({
    policy, trials: count, seeds: [1, count], direct, comeback, noContract, madrid, legends, worldPlayer,
    meanRetirementAge: Number((retireAge / (count - invalid - aborted)).toFixed(2)),
    ranks, invalid, aborted, examples,
  }))
  if (invalid + aborted > 0) process.exitCode = 1
}
