import { honorName } from '../data/competitions.ts'
import { BALANCE as B } from '../data/balance.ts'
import { choiceName, clubName, getClub, MADRID_ID } from '../data/clubs.ts'
import { CHOICE_COPY } from '../data/editorial.ts'
import type { Career, CareerStory, Choice, Decision, Honor, Rarity, Season, Stage } from '../types/game.ts'
import { growthOutlook, overall } from './player.ts'
import { careerOpportunity, recentForm } from './transfers.ts'

interface StoryArticle {
  id: string
  age: number
  headline: string
  body: string
  format: 'article' | 'flash'
  rarity: Rarity
  priority: number
}

const RARITY_PRIORITY: Record<Rarity, number> = { N: 32, R: 43, SR: 55, SSR: 78, UR: 94 }

function playerLine(career: Career, season: Season) {
  const { player } = career
  const performance = player.position === 'GK' ? `${season.saves}セーブ`
    : ['CB', 'SB'].includes(player.position) ? `${season.cleanSheets}試合で無失点`
      : `${season.goals}得点・${season.assists}アシスト`
  return `${season.age}歳の${player.position}、${player.name}は${clubName(season.clubId)}で${season.appearances}試合に出場し、${performance}を記録した。`
}

function elapsed(decision: Decision, season: Season) {
  const years = season.age - decision.age
  return years > 0 ? `${years}年前` : '今季開幕前'
}

export function choiceBrief(career: Career, choice: Choice) {
  const club = getClub(choice.clubId)
  const incumbent = getClub(career.clubId)
  const academy = choice.id === 'elite' || choice.id === 'local' || choice.id === 'abroad'
  let kind: keyof typeof CHOICE_COPY
  if (academy) kind = choice.id as 'elite' | 'local' | 'abroad'
  else if (choice.clubId === career.clubId) kind = 'stay'
  else if (choice.clubId === MADRID_ID) kind = 'madrid'
  else if (choice.clubId === 'dune-royals') kind = 'salary'
  else if (club && club.development >= 83) kind = 'develop'
  else if (incumbent && choice.opportunity > careerOpportunity(career, incumbent)) kind = 'minutes'
  else kind = 'contender'
  return {
    ...CHOICE_COPY[kind],
    starter: kind === 'madrid' && choice.opportunity === B.madrid.starterOffer.opportunity,
    growth: growthOutlook(career.player, { age: career.age, development: choice.development, opportunity: choice.opportunity }),
  }
}

export function decisionBrief(career: Career): string {
  const { player } = career
  const ovr = overall(player.skills, player.position)
  if (career.stage === 2) {
    return `${player.nationality}の${player.position}、${player.name}は15歳。総合能力${ovr}、潜在能力${player.pot}。18歳でプロ契約をつかむため、何を優先するか。`
  }
  const last = career.seasons.at(-1)
  const decision = career.decisions.at(-1)
  const previous = decision ? choiceName(decision.choice, career.seasons.find(row => row.age === decision.age - 1)?.clubId ?? null) : undefined
  const profile = `${clubName(career.clubId)}の${player.name}（${player.position}）。総合能力${ovr}、知名度${player.rep}、直近の活躍${Math.round(recentForm(career))}。`
  const track = last?.clubId ? `直近は${last.appearances}試合${last.honors.length ? `、${last.honors.map(honor => honorName(honor, last.clubId)).join('・')}を獲得` : ''}。` : ''
  return `${profile}${track}${previous ? `前の決断は「${previous}」。` : ''}`
}

export function comebackSeasons(career: Career) {
  let injury: Season | undefined
  const matches: { injury: Season; returnSeason: Season }[] = []
  for (const season of career.seasons) {
    if (!season.clubId) continue
    if (season.injury === 'major') injury = season
    else if (injury && season.age - injury.age <= B.stories.recoveryYears &&
      season.appearances >= B.stories.recoveryApps && season.rating >= B.stories.recoveryRating &&
      season.appearances - injury.appearances >= B.stories.recoveryIncrease) {
      matches.push({ injury, returnSeason: season })
      injury = undefined
    }
  }
  return matches
}

function firstHonor(career: Career, honor: Honor): Season | undefined {
  return career.seasons.find(season => season.honors.includes(honor))
}

export function careerNews(career: Career, stage: Stage = career.stage, limit: number = B.events.editorialLimit): StoryArticle[] {
  const seasons = career.seasons.filter(season => season.stage === stage)
  const last = seasons.at(-1)
  if (!last) return []
  const articles: StoryArticle[] = []
  const add = (article: StoryArticle) => articles.push(article)
  const { player } = career

  if (stage === 2 && career.firstContract !== 'pending') {
    const first = career.seasons.find(season => season.clubId)?.clubId ?? (career.stage === 2 ? career.clubId : null)
    const headline = career.firstContract === 'direct' ? '18歳、プロへの扉を開く'
      : career.firstContract === 'comeback' ? '扉は閉じなかった。下部リーグから再出発' : 'プロへの挑戦、18歳で幕を閉じる'
    const course = career.decisions[0]?.choice.name
    const start = course ? `15歳で「${course}」を選んだ` : '15歳から育成を続けた'
    const evidence = career.firstContract === 'direct' ? `${clubName(first)}とプロ契約を結んだ。`
      : career.firstContract === 'comeback' ? `最初の契約選考を逃したが、${clubName(first)}のトライアウトに合格した。`
        : '最初の契約選考と下部リーグのトライアウトを経て、現役を離れた。'
    add({ id: 'contract', age: 18, headline, body: `${start}${player.name}（${player.position}）。17歳を総合能力${last.ovr}で終え、${evidence}`, format: 'article', rarity: 'SR', priority: 105 })
  }

  const madrid = career.seasons.find(season => season.clubId === MADRID_ID)
  if (madrid?.stage === stage) {
    const before = career.seasons.find(season => season.age === madrid.age - 1)
    const accepted = career.decisions.some(decision => decision.age === madrid.age && decision.choice.clubId === MADRID_ID)
    add({ id: 'madrid', age: madrid.age, headline: `${clubName(MADRID_ID)}加入が決定`,
      body: `${player.name}（${player.position}）は${madrid.age}歳で${accepted ? '正式オファーを受諾。' : 'マドリードへ加入。'}${clubName(before?.clubId ?? null)}からマドリードへ渡り、初年度は${madrid.appearances}試合に出場した。`,
      format: 'flash', rarity: 'UR', priority: 120 })
  }

  const award = firstHonor(career, 'worldPlayer')
  if (award?.stage === stage) add({ id: 'award', age: award.age, headline: '世界最優秀選手賞、その名が呼ばれた',
    body: `${playerLine(career, award)} この年、初の世界最優秀選手賞を受賞した。`, format: 'flash', rarity: 'UR', priority: 110 })

  const continental = firstHonor(career, 'europe')
  if (continental?.stage === stage) add({ id: 'europe', age: continental.age, headline: '初めて掲げた欧州のトロフィー',
    body: `${playerLine(career, continental)} この年、${honorName('europe')}を制した。`, format: 'article', rarity: 'SSR', priority: 89 })

  const domestic = career.seasons.find(season => season.honors.includes('league') || season.honors.includes('cup'))
  if (domestic?.stage === stage && domestic.age !== continental?.age) {
    const cups = domestic.honors.filter(honor => honor === 'league' || honor === 'cup')
    add({ id: 'domestic', age: domestic.age, headline: 'クラブで手にした、初めての国内タイトル',
      body: `${playerLine(career, domestic)} ${cups.map(honor => honorName(honor, domestic.clubId)).join('と')}で優勝した。`,
      format: 'article', rarity: 'SR', priority: 66 })
  }

  const representative = career.seasons.find(season => season.international)
  if (representative?.stage === stage) add({ id: 'national', age: representative.age, headline: '母国代表から初の招集',
    body: `${playerLine(career, representative)} この年、初めて${player.nationality}代表に選ばれた。`,
    format: 'flash', rarity: 'SR', priority: 72 })

  for (const { injury, returnSeason } of comebackSeasons(career)) {
    if (returnSeason.stage !== stage) continue
    add({ id: `recovery-${injury.age}`, age: returnSeason.age, headline: '長期離脱から、ふたたび主力争いへ',
      body: `${injury.age}歳で長期離脱した年は${injury.appearances}試合。${playerLine(career, returnSeason)}`,
      format: 'article', rarity: 'SR', priority: 88 })
  }

  const latestMove = career.decisions.filter(decision => decision.stage !== 2 && decision.age <= last.age).at(-1)
  const previous = latestMove && career.seasons.find(season => season.age === latestMove.age - 1)
  if (latestMove && previous?.clubId && latestMove.choice.clubId) {
    const moved = latestMove.choice.clubId !== previous.clubId
    const joined = career.seasons.find(season => season.age === latestMove.age)
    if (moved && joined?.stage === stage && joined.clubId !== MADRID_ID) {
      add({ id: `move-${joined.age}`, age: joined.age, headline: joined.clubId === 'dune-royals' ? '高額契約を選んだ、その最初のシーズン' : '新天地で、最初の答えを出す',
        body: `${clubName(previous.clubId)}を離れた${player.name}は${clubName(joined.clubId)}へ。初年度は${joined.appearances}試合、総合能力${joined.ovrStart}から${joined.ovr}でシーズンを終えた。`,
        format: 'article', rarity: 'R', priority: 75 })
    }
    if (!moved && joined?.stage === stage) {
      add({ id: `stay-${joined.age}`, age: joined.age, headline: '残留の決断。その後の出場は',
        body: `${clubName(previous.clubId)}に残った${player.name}の出場は、前年の${previous.appearances}試合から今季${joined.appearances}試合へ。`,
        format: 'article', rarity: 'R', priority: 75 })
    }
    const breakout = moved && career.seasons.find(season => season.age > latestMove.age &&
      season.clubId === latestMove.choice.clubId && season.appearances >= B.stories.breakoutMinApps &&
      season.appearances - previous.appearances >= B.stories.breakoutExtraApps &&
      season.ovr - previous.ovr >= B.stories.breakoutOvrGain)
    if (breakout && breakout.stage === stage) {
      add({ id: `breakout-${latestMove.age}`, age: breakout.age, headline: 'あの移籍は間違いではなかった',
        body: `${elapsed(latestMove, breakout)}に${clubName(previous.clubId)}から移籍。${playerLine(career, breakout)} 移籍直前の${previous.appearances}試合、総合能力${previous.ovr}を上回った。`,
        format: 'article', rarity: 'SR', priority: 91 })
    }
  }

  const events = career.events.filter(event => event.stage === stage)
  for (const event of events) {
    if ((event.id === 'DEV-014' && award?.stage === stage) ||
        (event.id === 'DEV-M02' && continental?.stage === stage && continental.age === event.age) ||
        ((event.id === 'DEV-006' || event.id === 'DEV-007') && domestic?.age === event.age && articles.some(article => article.id === 'domestic')) ||
        (event.id === 'DEV-002' && articles.some(article => article.id.startsWith('recovery-') && article.age === event.age))) continue
    const season = seasons.find(entry => entry.age === event.age)
    if (!season) continue
    const attribution = season.clubId ? playerLine(career, season) : `${season.age}歳の${player.name}（${player.position}）。`
    add({ ...event, id: `event-${event.id}`, body: `${attribution} ${event.body}`, priority: RARITY_PRIORITY[event.rarity] })
  }

  if (!articles.length) {
    const totalApps = seasons.reduce((sum, season) => sum + season.appearances, 0)
    const initialOvr = seasons[0].ovrStart
    const titles = last.ovr > initialOvr ? ['実戦を重ね、能力を伸ばす', 'シーズンを重ねてつかんだ成長']
      : last.ovr < initialOvr ? ['変わりゆく役割を引き受けて', '積み上げた日々の先に']
      : ['積み重ねた出場、その現在地', '今季の足跡をたどる']
    add({ id: `roundup-${stage}`, age: last.age, headline: titles[(career.seed + stage) % titles.length],
      body: `${player.name}（${player.position}）はこの期間に${totalApps}試合出場。終盤は${clubName(last.clubId)}で、総合能力は${initialOvr}から${last.ovr}となった。`,
      format: 'article', rarity: 'N', priority: 10 })
  }

  const sorted = articles.sort((left, right) => right.priority - left.priority)
  return sorted.filter((article, index) => sorted.findIndex(row => row.id === article.id) === index)
    .slice(0, limit)
}

export function careerTurn(career: Career): CareerStory['turningPoints'] {
  const initial = career.seasons[0]
  const academy = career.decisions[0]?.choice.name
  const start = {
    age: 15, headline: academy ?? '15歳のスタート',
    detail: `総合能力${initial?.ovrStart ?? overall(career.player.skills, career.player.position)}からキャリアを始めた。`,
  }
  const standout = ([2, 3, 4, 5, 6, 7] as const).flatMap(stage => careerNews(career, stage))
    .filter(article => !article.id.startsWith('roundup-'))
    .sort((a, b) => b.priority - a.priority)
  const selected = standout.filter((row, index) => standout.findIndex(item => item.age === row.age) === index)
    .slice(0, 2).map(row => ({ age: row.age, headline: row.headline, detail: row.body }))
  return [start, ...selected].sort((a, b) => a.age - b.age)
}
