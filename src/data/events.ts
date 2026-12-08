import { HONOR_NAMES } from './competitions.ts'
import { DEV_CARDS } from './spinCopy.ts'
import type { Honor, ModifierTarget, Position, Rarity, Stage } from '../types/game.ts'

export interface EventConditions {
  stages?: readonly Stage[]
  minAge?: number
  maxAge?: number
  minOvr?: number
  maxOvr?: number
  minAppearances?: number
  minMadridSeasons?: number
  injury?: 'none' | 'minor' | 'major'
  honor?: Honor
  flag?: string
  absentFlag?: string
  playedForMadrid?: boolean
  positions?: readonly Position[]
  maxCondition?: number
}
export interface EventEffects {
  ovr?: number
  pot?: number
  rep?: number
  con?: number
  modifiers?: readonly { target: ModifierTarget; points: number; seasons: number }[]
  flags?: readonly string[]
  achievements?: readonly string[]
  departure?: boolean
}
export interface EventPresentation {
  shortTitle?: string
  shortBody?: string
  detailBody?: string
  visualId?: string
  animationId?: string
  inspiration?: string
}

export interface GameEvent {
  id: string
  category: 'common' | 'nonMadrid' | 'madrid'
  classification: string
  rarity: Rarity
  format: 'article' | 'flash'
  headline: string
  body: string
  conditions: EventConditions
  probability: number
  repeatable: boolean
  cooldownSeasons?: number
  presentation?: EventPresentation
  outcomes: readonly { chance: number; text?: string; effects: EventEffects }[]
}

const prototypes: readonly GameEvent[] = [
  {
    id: 'DEV-001', category: 'common', classification: '育成', rarity: 'R', format: 'article',
    headline: '個人指導で身につけた新しい武器', body: '育成コーチとの居残り練習が実り、苦手だったプレーに手応えをつかんだ。',
    conditions: { stages: [2, 3], maxAge: 20 }, probability: 21, repeatable: false,
    outcomes: [
      { chance: 80, effects: { ovr: 2, flags: ['mentored'] } },
      { chance: 20, text: '技術だけでなく、成長の余地も広がった。', effects: { pot: 2, ovr: 3, flags: ['mentored'] } },
    ],
  },
  {
    id: 'DEV-002', category: 'common', classification: '回復', rarity: 'R', format: 'article',
    headline: '復帰を支えたリハビリの日々', body: '力を取り戻すため、トレーナーとリハビリを続けた。',
    conditions: { minAge: 18, injury: 'major' }, probability: 37, repeatable: true, cooldownSeasons: 1,
    outcomes: [
      { chance: 65, effects: { con: 12, modifiers: [{ target: 'injury', points: -8, seasons: 2 }] } },
      { chance: 35, text: '復帰は遅れたが、焦らず次のシーズンに備える。', effects: { con: 5, ovr: -1 } },
    ],
  },
  {
    id: 'DEV-003', category: 'nonMadrid', classification: '逆境', rarity: 'N', format: 'article',
    headline: 'ベンチから見つめたシーズン', body: '監督の交代で役割が変わり、積み上げてきたものを見直すことになった。',
    conditions: { stages: [3, 4], maxOvr: 73 }, probability: 18, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: -3, con: -4, flags: ['benched'] } }],
  },
  {
    id: 'DEV-004', category: 'common', classification: '成長', rarity: 'SR', format: 'flash',
    headline: '遅れてやってきたブレイク', body: '粘り強く積み上げた技術が、試合の中で一気につながった。',
    conditions: { minAge: 22, maxAge: 32, minAppearances: 19, flag: 'benched' }, probability: 26, repeatable: false,
    outcomes: [{ chance: 100, effects: { pot: 3, ovr: 4, rep: 7, flags: ['breakout'], achievements: ['late-bloom'] } }],
  },
  {
    id: 'DEV-005', category: 'nonMadrid', classification: '移籍', rarity: 'R', format: 'flash',
    headline: 'ブレイクに沸くスタジアム', body: 'トップチームで頭角を現した選手に、次の移籍市場を見据えた視線が集まる。',
    conditions: { stages: [3, 5], minOvr: 71, minAppearances: 20 }, probability: 16, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 5, modifiers: [{ target: 'transfer', points: 12, seasons: 4 }] } }],
  },
  {
    id: 'DEV-006', category: 'common', classification: '大会', rarity: 'R', format: 'article',
    headline: 'リーグ制覇の祝勝会', body: 'リーグ優勝の夜、選手とサポーターが街に集まった。',
    conditions: { honor: 'league' }, probability: 21, repeatable: false,
    outcomes: [{ chance: 100, effects: { con: 5, rep: 4 } }],
  },
  {
    id: 'DEV-007', category: 'common', classification: '大会', rarity: 'R', format: 'flash',
    headline: 'カップ戦制覇にファンが歓喜', body: 'トロフィーをクラブに持ち帰り、歓声の中で優勝を祝った。',
    conditions: { honor: 'cup' }, probability: 27, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 3 } }],
  },
  {
    id: 'DEV-008', category: 'common', classification: '不調', rarity: 'N', format: 'article',
    headline: '遠征続きでコンディション低下', body: '移動が続き、練習と休養のバランスが崩れた。',
    conditions: { minAge: 19, minAppearances: 25, maxCondition: 94 }, probability: 11, repeatable: true, cooldownSeasons: 2,
    outcomes: [{ chance: 100, effects: { con: -12, modifiers: [{ target: 'injury', points: 6, seasons: 1 }] } }],
  },
  {
    id: 'DEV-009', category: 'nonMadrid', classification: '再挑戦', rarity: 'SR', format: 'article',
    headline: '下部リーグから届いた再評価', body: '目立たない場所で続けた仕事に、ようやく評価が追いついた。',
    conditions: { minAge: 19, minAppearances: 22, flag: 'comeback-contract' }, probability: 28, repeatable: false,
    outcomes: [{ chance: 100, effects: { pot: 2, ovr: 3, rep: 8, modifiers: [{ target: 'transfer', points: 10, seasons: 3 }] } }],
  },
  {
    id: 'DEV-010', category: 'common', classification: '晩年', rarity: 'SSR', format: 'article',
    headline: 'ベテランがつかんだもう一度の全盛期', body: '走る距離と位置取りを見直し、周囲を驚かせる復調を見せる。',
    conditions: { minAge: 34, minAppearances: 13 }, probability: 6, repeatable: false,
    outcomes: [{ chance: 100, effects: { pot: 2, ovr: 5, con: 12, flags: ['second-prime'], achievements: ['late-bloom'] } }],
  },
  {
    id: 'DEV-011', category: 'common', classification: '話題', rarity: 'R', format: 'flash',
    headline: 'トレーニング動画が拡散', body: '練習場で見せたプレーに、国内外から反応が寄せられた。',
    conditions: { minOvr: 65, minAppearances: 10 }, probability: 17, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 6, modifiers: [{ target: 'event', points: 5, seasons: 2 }] } }],
  },
  {
    id: 'DEV-012', category: 'common', classification: '不運', rarity: 'SR', format: 'article',
    headline: '練習場が使えない一週間', body: '予想外の悪天候で練習計画が白紙になった。',
    conditions: { absentFlag: 'weather-break' }, probability: 6, repeatable: false,
    outcomes: [
      { chance: 75, effects: { con: -6, flags: ['weather-break'] } },
      { chance: 25, text: '休養に切り替えたことが、思いがけず回復につながった。', effects: { con: 8, flags: ['weather-break'] } },
    ],
  },
  {
    id: 'DEV-013', category: 'nonMadrid', classification: '再出発', rarity: 'R', format: 'article',
    headline: '古巣の経験を新天地に還元', body: 'マドリードで学んだ練習方法を仲間と共有し、新しい居場所を見つけた。',
    conditions: { playedForMadrid: true, minAppearances: 8 }, probability: 35, repeatable: false,
    outcomes: [{ chance: 100, effects: { con: 7, rep: 3 } }],
  },
  {
    id: 'DEV-014', category: 'common', classification: '表彰', rarity: 'UR', format: 'flash',
    headline: '世界最優秀選手賞に選出', body: '世界最優秀選手賞の授賞式で、栄誉を手にした。',
    conditions: { honor: 'worldPlayer' }, probability: 100, repeatable: false,
    outcomes: [{ chance: 100, effects: { flags: ['world-gala'] } }],
  },
  {
    id: 'DEV-M01', category: 'madrid', classification: '象徴', rarity: 'SSR', format: 'article',
    headline: '伝説の背番号7を継承', body: '長い歴史を背負う番号が、新しいシーズンのユニフォームに刻まれた。',
    conditions: { minOvr: 91, minMadridSeasons: 2, minAppearances: 23, positions: ['CM', 'WG', 'CF', 'SB'] }, probability: 16, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 7, flags: ['number-seven'], achievements: ['number-seven'] } }],
  },
  {
    id: 'DEV-M02', category: 'madrid', classification: '大会', rarity: 'SR', format: 'flash',
    headline: '90分＋3分の奇跡', body: `${HONOR_NAMES.europe}の優勝を決めた夜。最後まで諦めなかったチームが歓声に包まれた。`,
    conditions: { honor: 'europe', minAppearances: 16 }, probability: 45, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 5 } }],
  },
  {
    id: 'DEV-M03', category: 'madrid', classification: '反撃', rarity: 'SR', format: 'article',
    headline: 'レモンターダの主役', body: '補強への疑問が報じられてから、出場機会を重ねて評価を覆した。',
    conditions: { flag: 'madrid-disappointment', minAppearances: 25, minOvr: 84 }, probability: 26, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 6, con: 6, flags: ['madrid-rebound'] } }],
  },
  {
    id: 'DEV-M04', category: 'madrid', classification: 'リーダー', rarity: 'SSR', format: 'article',
    headline: 'キャプテンに就任', body: 'ピッチ内外での姿勢を評価され、クラブの腕章を託された。',
    conditions: { minAge: 30, minMadridSeasons: 3, minAppearances: 23 }, probability: 19, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 6, con: 5, flags: ['madrid-captain'] } }],
  },
  {
    id: 'DEV-M05', category: 'madrid', classification: '逆境', rarity: 'R', format: 'flash',
    headline: '期待外れの大型補強という評価', body: '高い期待と出場機会の隔たりに、厳しい見出しが並んだ。',
    conditions: { maxOvr: 88, maxAge: 33 }, probability: 22, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: -5, con: -4, flags: ['madrid-disappointment'] } }],
  },
  {
    id: 'DEV-M06', category: 'madrid', classification: '退団', rarity: 'SR', format: 'article',
    headline: 'ファンに惜しまれながら退団', body: '今季限りでの退団を発表した。最後の挨拶に、スタンドから大きな拍手を浴びた。',
    conditions: { minAge: 37, maxAge: 41, minMadridSeasons: 2 }, probability: 13, repeatable: false,
    outcomes: [{ chance: 100, effects: { rep: 4, departure: true, flags: ['madrid-farewell'] } }],
  },
]

export const LEGACY_EVENTS: readonly GameEvent[] = prototypes.map(event => {
  const copy = DEV_CARDS[event.id]
  return copy ? { ...event, presentation: { shortTitle: copy[0], shortBody: copy[1] } } : event
})

const eventsById = new Map(LEGACY_EVENTS.map(event => [event.id, event]))
export const getEvent = (id: string) => eventsById.get(id)
