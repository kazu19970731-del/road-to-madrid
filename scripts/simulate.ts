import { balanceMetrics } from './balance-metrics.ts'
import { eventMetrics } from './event-metrics.ts'
import { competitionMetrics } from './competition-metrics.ts'
import { POLICIES, careerIssues, simulateResult } from './model.ts'

const count = Number(process.argv[2] ?? 10000)
if (!Number.isSafeInteger(count) || count < 1) throw new Error('Enter an integer trial count per policy.')

for (const policy of POLICIES) {
  const competitions = competitionMetrics()
  const events = eventMetrics()
  const balance = balanceMetrics()
  let direct = 0
  let comeback = 0
  let noContract = 0
  let madridOffers = 0
  let madridAcceptances = 0
  let madrid = 0
  let legends = 0
  let worldPlayer = 0
  let retireAge = 0
  let specialEvents = 0
  let spins = 0
  let primeTotal = 0
  let primeSamples = 0
  let invalid = 0
  let aborted = 0
  const ranks: Record<string, number> = { SSS: 0, SS: 0, S: 0, A: 0, B: 0, C: 0, D: 0 }
  const endings: Record<string, number> = {}
  const madridRoles: Record<string, number> = {}
  const examples: Record<string, number> = {}

  for (let seed = 1; seed <= count; seed++) {
    try {
      const { career, result, madridOffer, madridAccepted } = simulateResult(seed, policy)
      competitions.collect(career)
      events.collect(career, result)
      const issues = careerIssues(career, result)
      if (issues.length > 0) {
        invalid++
        if (invalid <= 3) console.error(policy, seed, issues)
        continue
      }
      balance.collect(career, result)
      ranks[result.rank]++
      endings[result.title] = (endings[result.title] ?? 0) + 1
      madridOffers += Number(madridOffer)
      madridAcceptances += Number(madridAccepted)
      retireAge += result.age
      specialEvents += career.events.length
      spins += career.seasons.length
      const prime = career.seasons.find(season => season.age === 27)
      if (prime) { primeTotal += prime.ovr; primeSamples++ }
      if (result.firstContract === 'direct') direct++
      if (result.firstContract === 'comeback') { comeback++; examples.comeback ??= seed }
      if (result.firstContract === 'none') { noContract++; examples.noContract ??= seed }
      if (result.madrid) {
        madrid++
        madridRoles[result.madrid.role] = (madridRoles[result.madrid.role] ?? 0) + 1
        examples.madrid ??= seed
      }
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
    policy, trials: count, seeds: [1, count], direct, comeback, noContract, madridOffers, madridAcceptances, madrid, legends, worldPlayer,
    meanRetirementAge: Number((retireAge / (count - invalid - aborted)).toFixed(2)),
    meanSpecialEvents: Number((specialEvents / (count - invalid - aborted)).toFixed(2)),
    meanSpins: Number((spins / (count - invalid - aborted)).toFixed(2)),
    meanAge27Ovr: primeSamples ? Number((primeTotal / primeSamples).toFixed(2)) : null,
    competitions: competitions.report(), events: events.report(), balance: balance.report(), ranks, endings, madridRoles, invalid, aborted, examples,
  }))
  if (invalid + aborted > 0) process.exitCode = 1
}
