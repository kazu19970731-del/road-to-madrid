import { BALANCE as B } from '../data/balance.ts'
import { ACADEMIES, CLUBS, getClub, LOWER_LEAGUE_ID, MADRID_ID } from '../data/clubs.ts'
import type { Career, Choice, Club, Player } from '../types/game.ts'
import { overall } from './player.ts'
import { clamp, roll, sample, type Random } from './random.ts'

export function modifierPoints(career: Career, target: 'event' | 'transfer' | 'injury', age = career.age): number {
  const total = career.modifiers.reduce((points, effect) =>
    points + (effect.target === target && effect.startsAt <= age && age <= effect.expiresAt ? effect.points : 0), 0)
  const cap = target === 'transfer' ? B.events.transferCap : target === 'injury' ? B.events.injuryCap : 100
  return clamp(total, -cap, cap)
}

export function opportunity(player: Player, club: Club): number {
  const M = B.market
  const ability = overall(player.skills, player.position)
  return Math.round(clamp(M.opportunityBase +
    (ability - club.competition) * M.opportunityAbility +
    (player.traits.adaptation - B.growth.neutralTrait) * M.adaptationWeight,
  M.opportunityMin, M.opportunityMax))
}

export function careerOpportunity(career: Career, club: Club): number {
  const M = B.market
  const previous = career.seasons.at(-1)?.clubId
  const starter = B.madrid.starterOffer
  if (club.id === MADRID_ID && previous && previous !== MADRID_ID &&
      overall(career.player.skills, career.player.position) >= starter.minOvr &&
      career.player.rep >= starter.minRep && recentForm(career) >= starter.minForm) return starter.opportunity
  const change = !previous ? 0 : previous === club.id ? M.retentionOpportunity
    : -(100 - career.player.traits.adaptation) * M.adaptationPenaltyWeight
  return Math.round(clamp(opportunity(career.player, club) + change, M.opportunityMin, M.opportunityMax))
}

export function salaryFor(player: Player, club: Club): number {
  const M = B.market
  const premium = club.id === 'dune-royals' ? M.farMarketPremium : 1
  return Math.max(M.salaryFloor, Math.round(club.finances / M.salaryFinanceScale *
    Math.max(0, overall(player.skills, player.position) - M.salaryOvrBase) / M.salaryAbilityScale *
    club.tier * premium * 100) / 100)
}

export function recentForm(career: Career): number {
  const seasons = career.seasons.filter(season => season.clubId && season.appearances > 0).slice(-B.market.formYears)
  return seasons.length
    ? seasons.reduce((total, season) => total + season.rating, 0) / seasons.length
    : B.market.unplayedForm
}

export function marketScore(career: Career): number {
  const [abilityWeight, reputationWeight, formWeight] = B.market.weights
  return overall(career.player.skills, career.player.position) * abilityWeight +
    career.player.rep * reputationWeight + recentForm(career) * formWeight
}

export function academyChoices(): Choice[] {
  return ACADEMIES.map(({ id, name, description, development, opportunity, prestige }) =>
    ({ id, name, description, development, opportunity, prestige, clubId: null, salary: 0 }))
}

export function assignClub(career: Career, clubId: string, salary: number): void {
  career.clubId = clubId
  career.salary = salary
}

export function signFirstContract(career: Career, rng: Random): void {
  const academy = ACADEMIES.find(row => row.id === career.academyId)
  if (!academy) throw new Error('Academy decision is missing')
  const M = B.market
  const player = career.player
  const ovr = overall(player.skills, player.position)
  const scoutValue = ovr + (academy.prestige - B.growth.neutralDevelopment) * M.academyPrestigeWeight
  const candidates = academy.clubIds
    .map(id => getClub(id)!)
    .filter(club => scoutValue >= M.floorByTier[club.tier] + M.academyTierFloorOffset)
    .sort((a, b) => b.tier - a.tier)
  const domestic = candidates.find(club => club.region === player.nationality)
  const directChance = M.directBaseChance + (scoutValue - M.directMinOvr) * M.contractOvrWeight
  if (ovr >= M.directMinOvr && candidates.length > 0 && roll(rng, directChance)) {
    const club = (academy.id === 'local' ? domestic : undefined) ??
      sample(rng, candidates.slice(0, M.academyTierAccess))!
    assignClub(career, club.id, salaryFor(player, club))
    career.firstContract = 'direct'
    return
  }
  const comebackChance = M.comebackBaseChance + (ovr - M.lowerLeagueMinOvr) * M.comebackOvrWeight
  if (ovr >= M.lowerLeagueMinOvr && roll(rng, comebackChance)) {
    const club = getClub(LOWER_LEAGUE_ID)!
    assignClub(career, club.id, salaryFor(player, club))
    career.firstContract = 'comeback'
    return
  }
  career.firstContract = 'none'
  career.retirement = { age: career.age, reason: 'プロ契約に届かず、下部リーグのトライアウトを経て競技生活に区切りをつけた。' }
}

function clubChoice(career: Career, club: Club): Choice {
  const stay = career.clubId === club.id
  const projectedOpportunity = careerOpportunity(career, club)
  const description = stay
    ? club.id === MADRID_ID ? 'マドリードで積み上げた立場を守り、クラブ史に名を刻む。' : 'これまでのチームでポジションを守り、次の結果を残す。'
    : club.id === MADRID_ID ? (projectedOpportunity === B.madrid.starterOffer.opportunity
      ? '今季の主力候補として正式オファー。次の年もポジションを守れるか。'
      : `${club.name}からの正式オファー。高い期待に応えられるか。`)
      : club.id === 'dune-royals' ? '高額契約を受け、リーグと生活の環境を変える。' : `クラブ格 ${club.tier}の${club.region}のクラブからの正式オファー。`
  const salary = stay
    ? Math.max(career.salary, Math.round(salaryFor(career.player, club) * B.market.salaryRetentionRaise * 100) / 100)
    : salaryFor(career.player, club)
  return {
    id: club.id, name: stay ? `${club.name}に残留` : club.name, description, clubId: club.id,
    development: club.development, opportunity: projectedOpportunity, prestige: club.prestige, salary,
  }
}

export function marketChoices(career: Career, rng: Random): Choice[] {
  const M = B.market
  const current = getClub(career.clubId)
  const ovr = overall(career.player.skills, career.player.position)
  const score = marketScore(career)
  const modifier = modifierPoints(career, 'transfer')
  const form = recentForm(career)
  const last = career.seasons.at(-1)
  const watched = current && current.tier <= M.scoutingTier && last &&
    last.appearances >= M.scoutingApps && form >= M.scoutingForm
  const madridRules = career.stage === 4 ? B.madrid.young : B.madrid.established
  const offers = CLUBS.filter(club => {
    if (club.id === current?.id) return false
    if (club.id === MADRID_ID) {
      if (ovr < madridRules.minOvr || career.player.rep < madridRules.minRep ||
          form < madridRules.minForm || score < madridRules.minMarket) return false
      return roll(rng, Math.min(B.madrid.maximumChance, madridRules.baseChance +
        (score - madridRules.minMarket) * B.madrid.excessWeight + modifier))
    }
    const floor = club.marketFloor - (watched && club.tier > current.tier ? M.scoutFloorDiscount : 0)
    if (score < floor) return false
    if (club.id === 'dune-royals' && (career.stage !== M.finalMoveStage || ovr < M.farMarketMinOvr)) return false
    return roll(rng, M.baseChance + (score - floor) * M.excessWeight + modifier -
      Math.max(0, career.age - M.olderAge) * M.marketAgeWeight)
  })
  const madrid = offers.find(club => club.id === MADRID_ID)
  const highSalary = offers.find(club => club.id === 'dune-royals')
  const other = offers.filter(club => club !== madrid && club !== highSalary)
  const best = [...other].sort((left, right) => right.prestige - left.prestige)[0]
  const choices = [madrid, highSalary, best].filter((club): club is Club => Boolean(club))
  while (choices.length < M.viableOffers) {
    const club = sample(rng, other.filter(candidate => !choices.includes(candidate)))
    if (!club) break
    choices.push(club)
  }
  const fallback = getClub(LOWER_LEAGUE_ID)!
  if (!current && choices.length === 0) choices.push(fallback)
  return [...(current ? [current] : []), ...choices].map(club => clubChoice(career, club))
}
