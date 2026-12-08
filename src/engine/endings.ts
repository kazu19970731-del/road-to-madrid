import { BALANCE as B } from '../data/balance.ts'
import { choiceName, clubName, getClub, MADRID_ID } from '../data/clubs.ts'
import type { Career, CareerResult, CareerStory } from '../types/game.ts'
import { careerTurn, comebackSeasons } from './editorial.ts'

type Outcome = Pick<CareerResult, 'stats' | 'clubs' | 'honors' | 'madrid' | 'earnings' | 'age' | 'bestOvr'>
type Ending = { id: string; title: string; headline: string; highlight: string }

function chooseEnding(career: Career, result: Outcome): Ending {
  const S = B.stories
  const { stats, clubs, honors, madrid, earnings, age, bestOvr } = result
  const initialClub = clubs[0]
  const lastClub = clubs.at(-1)
  const recovery = comebackSeasons(career).at(-1)
  const latePeak = career.seasons.find(season => season.ovr === bestOvr || season.ovrStart === bestOvr)
  const beforeLate = career.seasons.find(season => season.age === S.lateAge - 1)
  const oneClub = initialClub && clubs.every(spell => spell.clubId === initialClub.clubId)
  const hero = clubs.find(spell => {
    if (spell.to - spell.from + 1 < S.heroYears) return false
    const spellSeasons = career.seasons.filter(season => season.clubId === spell.clubId && season.age >= spell.from && season.age <= spell.to)
    return spellSeasons.reduce((total, season) => total + season.appearances, 0) >= S.heroGames &&
      spellSeasons.reduce((total, season) => total + season.honors.filter(honor => honor !== 'worldPlayer').length, 0) >= S.heroTrophies
  })
  if (madrid?.legend) return {
    id: 'madrid-legend', title: 'コロナの伝説', headline: 'マドリードで、名前が歴史になる',
    highlight: `${clubName(MADRID_ID)}で${madrid.seasons}季、${madrid.appearances}試合。欧州優勝${madrid.europe}回、在籍中の世界最優秀選手賞${madrid.awards}回を記録した。`,
  }
  if (honors.worldPlayer) return {
    id: 'world', title: '世界最高の選手', headline: 'あの日の才能を、世界が知った',
    highlight: `世界最優秀選手賞を${honors.worldPlayer}回受賞。最高総合能力は${bestOvr}だった。`,
  }
  if (madrid) return {
    id: `madrid-${madrid.role}`, title: madrid.role, headline: 'マドリードにたどり着いた、その先',
    highlight: `${clubName(MADRID_ID)}では${madrid.seasons}季、${madrid.appearances}試合。クラブでの最終評価は「${madrid.role}」となった。`,
  }
  if ((stats.seasons === 0 || age < B.result.earlyPromiseAge) && career.player.pot >= S.lostTalentPotential) return {
    id: 'lost-talent', title: '消えた神童', headline: '大きな可能性を残したまま',
    highlight: `潜在能力は${career.player.pot}まで見込まれたが、${age}歳でキャリアを終えた。`,
  }
  if (stats.seasons === 0 || age < B.result.earlyPromiseAge) return {
    id: 'unfinished', title: '夢半ばでの引退', headline: '次のシーズンを迎える前に',
    highlight: career.retirement?.reason ?? '競技生活に区切りをつけた。',
  }
  if (career.firstContract === 'comeback' && clubs.some(spell => (getClub(spell.clubId)?.tier ?? 0) >= S.comeUpTier) &&
      bestOvr >= S.comeUpPeak) return {
    id: 'rise', title: '下部リーグからの成り上がり', headline: '下部リーグが、出発点になった',
    highlight: `最初のプロ契約を逃して再挑戦。最初の所属は${clubName(initialClub?.clubId ?? null)}、最高総合能力は${bestOvr}まで伸びた。`,
  }
  if (earnings >= S.wealthyEarnings && clubs.some(spell => spell.clubId === 'dune-royals')) return {
    id: 'wealth', title: '経済的に成功した大富豪', headline: '最後に選んだのは、自分の将来',
    highlight: `${clubName('dune-royals')}の高額契約を選んだキャリア。全所属を合わせた年俸は${Math.round(earnings * 100).toLocaleString('ja-JP')}万ユーロに達した。`,
  }
  if (latePeak && beforeLate && latePeak.age >= S.lateAge && bestOvr - beforeLate.ovr >= S.lateGain &&
      career.player.pot >= S.latePotential) return {
    id: 'late', title: '遅咲きの天才', headline: '才能が開いたのは、30歳を過ぎてから',
    highlight: `${beforeLate.age}歳時点の総合能力${beforeLate.ovr}から、${latePeak.age}歳でキャリア最高の${bestOvr}に達した。`,
  }
  if (stats.internationals >= S.representativeYears) return {
    id: 'nation', title: '母国代表の英雄', headline: '長く、母国から呼ばれ続けた',
    highlight: `${career.player.nationality}代表に計${stats.internationals}シーズン選出された。`,
  }
  if (oneClub && stats.seasons >= S.oneClubYears && stats.appearances >= S.oneClubGames) return {
    id: 'one-club', title: 'ワンクラブマン', headline: 'プロとして着たのは、ひとつのユニフォーム',
    highlight: `プロ生活${stats.seasons}季のすべてを${clubName(initialClub.clubId)}で過ごし、${stats.appearances}試合に出場した。`,
  }
  if (hero) return {
    id: 'hero', title: 'クラブの英雄', headline: '結果を残した場所が、古巣になる',
    highlight: `${hero.from}歳から${hero.to}歳まで${clubName(hero.clubId)}に在籍。その期間に主要タイトルを複数獲得した。`,
  }
  if (recovery) return {
    id: 'phoenix', title: '怪我から復活した不死鳥', headline: '長期離脱の先に、もう一度ピッチがあった',
    highlight: `${recovery.injury.age}歳の長期離脱を経て、${recovery.returnSeason.age}歳に${recovery.returnSeason.appearances}試合に出場した。`,
  }
  if (age >= S.veteranAge) return {
    id: 'veteran', title: '不屈のベテラン', headline: '最後まで、出場の機会を求めて',
    highlight: `${age}歳まで現役を続け、${stats.seasons}季を戦った。通算出場は${stats.appearances}試合。`,
  }
  return {
    id: 'club-career', title: 'クラブを支えた選手', headline: '出場を重ねて、自分の場所をつくった',
    highlight: `最後の所属は${clubName(lastClub?.clubId ?? null)}。通算${stats.appearances}試合、最高総合能力${bestOvr}でキャリアを終えた。`,
  }
}

export function finishStory(career: Career, result: Outcome): { title: string; story: CareerStory } {
  const ending = chooseEnding(career, result)
  const first = career.decisions[0]
  const last = career.decisions.length > 1 ? career.decisions.at(-1) : undefined
  const origin = first ? `15歳の${career.player.name}が選んだのは「${choiceName(first.choice, null)}」。` : ''
  const decision = last ? `${last.age}歳では「${choiceName(last.choice, career.seasons.find(row => row.age === last.age - 1)?.clubId ?? null)}」を選んだ。` : ''
  return {
    title: ending.title,
    story: {
      id: ending.id, headline: ending.headline, feature: `${origin}${decision}${ending.highlight}`,
      turningPoints: careerTurn(career),
    },
  }
}
