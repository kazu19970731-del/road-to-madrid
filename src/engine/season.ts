import { BALANCE as B } from '../data/balance.ts'
import { canEnter } from '../data/competitions.ts'
import { ACADEMIES, getClub } from '../data/clubs.ts'
import type { Career, Season } from '../types/game.ts'
import { playCompetitions, seasonHonors } from './competitions.ts'
import { grow, overall } from './player.ts'
import { ability, between, clamp, integer, roll, type Random } from './random.ts'
import { careerOpportunity, modifierPoints } from './transfers.ts'

function injuryFor(career: Career, rng: Random): Season['injury'] {
  const I = B.injury
  const { player, age } = career
  const chance = I.baseChance - player.traits.injuryResistance * I.resistanceWeight +
    (99 - player.con) * I.conditionWeight + Math.max(0, age - I.olderAge) * I.ageWeight +
    modifierPoints(career, 'injury')
  if (!roll(rng, chance)) return 'none'
  return roll(rng, I.majorChance) ? 'major' : 'minor'
}

export function playSeason(career: Career, rng: Random): Season {
  const { age, player, stage } = career
  const club = getClub(career.clubId)
  const academy = stage === 2 ? ACADEMIES.find(row => row.id === career.academyId) : undefined
  const P = B.performance
  const I = B.injury
  const injury = injuryFor(career, rng)
  const injuryLoss = injury === 'major' ? I.majorConLoss : injury === 'minor' ? I.minorConLoss : 0
  player.con = ability(player.con + integer(rng, ...I.recovery) - I.seasonLoad - injuryLoss)

  const decision = career.decisions.at(-1)
  const agreedOpportunity = decision?.age === age && decision.choice.clubId === club?.id
    ? decision.choice.opportunity : undefined
  const chanceToPlay = club ? agreedOpportunity ?? careerOpportunity(career, club) : academy?.opportunity ?? 0
  const injuryFactor = injury === 'major' ? I.majorAppearanceFactor : injury === 'minor' ? I.minorAppearanceFactor : 1
  const ovrStart = overall(player.skills, player.position)
  const appearances = club ? clamp(Math.round(P.maxMatches * chanceToPlay / 100 * injuryFactor +
    integer(rng, ...P.matchVariance)), 0, P.maxMatches) : 0
  const baseRating = club && appearances > 0 ? ability(P.base + ovrStart * P.abilityWeight +
    player.con * P.conditionWeight + (player.traits.clutch - B.growth.neutralTrait) * P.clutchWeight -
    club.competition * P.oppositionWeight + between(rng, ...P.variance)) : P.noClubRating

  grow(player, {
    age, development: club?.development ?? academy?.development ?? B.growth.neutralDevelopment,
    opportunity: chanceToPlay * injuryFactor, injury,
  }, rng)
  const ovr = overall(player.skills, player.position)
  const rates = P.rates[player.position]
  const production = rates.map(rate => Math.round(appearances * rate * between(rng, ...P.productionVariance) *
    (1 + (baseRating / 100 - P.neutralProductionForm) * P.productionFormWeight)))
  const [goals, assists, rawCleanSheets, saves] = production
  const cleanSheets = Math.min(appearances, rawCleanSheets)
  const normalized = [goals, assists, cleanSheets, saves]
    .flatMap((value, index) => rates[index] > 0
      ? [clamp(value / Math.max(1, appearances * rates[index]), 0, P.normalizedFormCap)] : [])
  const productionRating = P.normalizedFormBase +
    (normalized.reduce((sum, value) => sum + value, 0) / normalized.length - 1) * P.normalizedFormScale
  const rating = appearances > 0
    ? ability(baseRating * (1 - P.normalizedFormWeight) + productionRating * P.normalizedFormWeight) : baseRating
  const season: Season = {
    age, stage, clubId: career.clubId, ovrStart, ovr, pot: player.pot, appearances,
    goals, assists, cleanSheets, saves,
    rating, condition: player.con, injury, international: false, eligible: club?.eligible.filter(id => canEnter(club, id)) ?? [],
    honors: [], competitions: {}, clubRating: 0, salary: career.salary,
  }
  if (!club) {
    if (academy) player.rep = ability(player.rep + integer(rng, ...P.repYouthGain))
    return season
  }

  const H = B.honors
  season.competitions = playCompetitions(club, season, rng)
  season.honors = season.eligible.filter(id => {
    const record = season.competitions?.[id]
    return record?.won && record.contributed
  })
  const won = seasonHonors(season)
  const scouting = club.tier <= B.market.scoutingTier && appearances >= B.market.scoutingApps &&
    rating >= B.market.scoutingForm ? P.lowTierScoutingRep : 0
  player.rep = ability(player.rep + (rating - P.formBaseline) * P.repRatingWeight +
    appearances * P.repAppearanceWeight + club.tier * P.repTierWeight +
    (player.traits.starPower - B.growth.neutralTrait) * P.repStarWeight - P.repBaseline +
    scouting + won.length * P.repHonor - (injury === 'major' ? P.repInjuryLoss : 0))
  season.international = ovr >= P.internationalMinOvr && rating >= P.internationalMinRating &&
    roll(rng, P.internationalChance + (player.rep - P.formBaseline) * P.internationalRepWeight)

  const awardScore = ovr * H.awardWeights.ovr + player.rep * H.awardWeights.rep +
    rating * H.awardWeights.rating + won.length * H.titleBonus +
    (won.includes('europe') ? H.majorTitleBonus : 0)
  const pastWinner = career.seasons.some(entry => entry.honors.includes('worldPlayer'))
  if (club.tier >= H.awardTier && (club.tier >= H.awardContinentalMinTier || won.includes('europe')) &&
    ovr >= H.awardOvr && player.rep >= H.awardRep &&
    rating >= H.awardRating && awardScore >= H.awardScore && appearances >= P.minAwardAppearances &&
    roll(rng, (H.awardChance + (awardScore - H.awardScore) * H.awardScoreWeight) *
      (pastWinner ? H.afterAwardMultiplier : 1))) {
    won.push('worldPlayer')
    player.rep = ability(player.rep + P.repAward)
  }
  season.honors = won
  season.clubRating = ability(P.clubRatingBase + (rating - P.formBaseline) * P.clubFormWeight +
    appearances * P.clubMinutesWeight + won.length * H.titleBonus)
  return season
}

export function assessRetirement(career: Career, season: Season, rng: Random): string | null {
  const R = B.retirement
  if (season.age >= B.maxAge) return '42歳のシーズンを終え、長い現役生活に区切りをつけた。'
  if (season.age >= R.normalAge) {
    const chance = R.baseChance + (season.age - R.normalAge) * R.ageSlope +
      Math.max(0, R.lowOvr - season.ovr) * R.lowOvrWeight -
      (career.player.traits.professionalism - B.growth.neutralTrait) * R.professionalismWeight
    if (roll(rng, chance)) return '体力や出場機会の変化を受け、今季限りで現役を引退した。'
  }
  if (season.age >= R.earlyAge && season.ovr < R.earlyOvr && season.injury === 'major' &&
    roll(rng, R.earlyChance + R.injuryChance)) return '長期離脱から復帰を目指したが、現役を離れる決断をした。'
  return null
}
