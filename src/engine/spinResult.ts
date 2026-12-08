import { BALANCE as B } from '../data/balance.ts'
import { clubName, MADRID_ID } from '../data/clubs.ts'
import { honorName } from '../data/competitions.ts'
import { getEvent } from '../data/events.ts'
import { seasonHonors } from './competitions.ts'
import { RATING_KEYS, type Career, type Player, type RatingSnapshot, type Season, type SpinCard } from '../types/game.ts'
import { overall } from './player.ts'
import { marketScore } from './transfers.ts'

export function ratingSnapshot(player: Player): RatingSnapshot {
  return { OVR: overall(player.skills, player.position), POT: player.pot, REP: player.rep, CON: player.con, ...player.skills }
}

export function ratingChanges(before: RatingSnapshot, after: RatingSnapshot): Partial<RatingSnapshot> {
  return Object.fromEntries(RATING_KEYS.filter(key => before[key] !== after[key]).map(key => [key, after[key] - before[key]]))
}

export function seasonCard(career: Career, season: Season): SpinCard {
  const honors = seasonHonors(season)
  if (honors.includes('worldPlayer')) return {
    kind: 'worldPlayer', rarity: 'UR', headline: honorName('worldPlayer'), honor: 'worldPlayer', body: '世界最高の選手に選出された。',
  }
  if (season.clubId === MADRID_ID && !career.seasons.some(row => row.age < season.age && row.clubId === MADRID_ID)) {
    return { kind: 'madrid', rarity: 'UR', headline: 'マドリード初陣', body: `${clubName(MADRID_ID)}で初年度、${season.appearances}試合に出場。` }
  }
  if (season.age === 17 && career.firstContract !== 'pending') {
    if (career.firstContract === 'none') return { kind: 'contract', rarity: 'R', headline: '契約に届かず', body: 'トライアウトを経て、競技生活に区切りをつけた。' }
    if (career.firstContract === 'comeback') return { kind: 'contract', rarity: 'SR', headline: '下部リーグへ', body: 'トライアウトを突破。下部リーグで再出発。' }
    return { kind: 'contract', rarity: 'SR', headline: 'プロ契約を獲得', body: '育成年代を終え、プロとしての道が開けた。' }
  }
  const trophy = honors.includes('europe') ? 'europe' : honors.find(honor => honor === 'league' || honor === 'cup')
  const event = career.events.find(row => row.age === season.age && row.clubId === season.clubId)
  const definition = event && getEvent(event.id)
  const eventTitle = definition?.conditions.honor
  if (event && (!eventTitle || honors.includes(eventTitle)) &&
      (event.rarity !== 'N' || (!trophy && season.injury !== 'major'))) {
    const copy = definition?.presentation
    return { kind: 'event', rarity: event.rarity, headline: copy?.shortTitle ?? 'シーズンの転機',
      body: copy?.shortBody ?? '出来事の詳細を履歴に記録した。' }
  }
  if (trophy) return { kind: 'trophy', rarity: trophy === 'europe' ? 'SSR' : 'SR', honor: trophy,
    headline: `${honorName(trophy, season.clubId)}優勝`, body: 'クラブでタイトルを獲得した。' }
  if (season.injury === 'major') return { kind: 'injury', rarity: 'SR', headline: '長期離脱', body: '負傷で出場機会が減った。' }
  if (season.injury === 'minor') return { kind: 'injury', rarity: 'R', headline: '負傷で一歩後退', body: 'コンディションと出場機会に影響した。' }

  return ordinaryCard(season)
}

export function ordinaryCard(season: Season): SpinCard {
  const delta = season.ovr - season.ovrStart
  return delta > 0 ? { kind: 'normal', rarity: 'N', headline: '順調な成長', body: '練習と実戦を重ねて、力を伸ばした。' }
    : delta < 0 ? { kind: 'normal', rarity: 'N', headline: '能力が下降', body: '総合能力が前のシーズンを下回った。' }
    : { kind: 'normal', rarity: 'N', headline: '平穏なシーズン', body: '総合能力を維持してシーズンを終えた。' }
}

export function marketValue(career: Career): number {
  if (!career.clubId) return 0
  const { peakAge, ageFloor, ageDecline, maxMillions } = B.valuation
  const ageFactor = Math.max(ageFloor, 1 - Math.max(0, career.age - peakAge) * ageDecline)
  return Math.round((marketScore(career) / 99) ** 3 * maxMillions * ageFactor * 10) / 10
}
