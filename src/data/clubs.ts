import type { Club, Competition } from '../types/game.ts'

const domestic: readonly Competition[] = ['league', 'cup']
const continental: readonly Competition[] = [...domestic, 'europe']

export const MADRID_ID = 'madrid-corona'
export const LOWER_LEAGUE_ID = 'harbor-rovers'
export const FREE_AGENT_CLUB = '練習生'
export const CLUBS: readonly Club[] = [
  { id: MADRID_ID, name: 'マドリード・コロナ', region: 'スペイン', tier: 6, development: 83, competition: 91, prestige: 99, finances: 95, trophyPower: 96, eligible: continental, marketFloor: 86 },
  { id: 'munich-alpen', name: 'ミュンヘン・アルペン', region: 'ドイツ', tier: 5, development: 80, competition: 85, prestige: 92, finances: 87, trophyPower: 88, eligible: continental, marketFloor: 81 },
  { id: 'barcelona-grana', name: 'バルセロナ・グラナ', region: 'スペイン', tier: 5, development: 87, competition: 83, prestige: 93, finances: 84, trophyPower: 87, eligible: continental, marketFloor: 80 },
  { id: 'london-regent', name: 'ロンドン・リージェント', region: 'イングランド', tier: 5, development: 77, competition: 85, prestige: 90, finances: 94, trophyPower: 84, eligible: continental, marketFloor: 80 },
  { id: 'northern-forge', name: 'ノーザン・フォージ', region: 'イングランド', tier: 4, development: 74, competition: 76, prestige: 77, finances: 88, trophyPower: 72, eligible: continental, marketFloor: 73 },
  { id: 'rhine-jugend', name: 'ライン・ユーゲント', region: 'ドイツ', tier: 4, development: 92, competition: 73, prestige: 77, finances: 70, trophyPower: 68, eligible: continental, marketFloor: 72 },
  { id: 'riviera-azure', name: 'リヴィエラ・アジュール', region: 'フランス', tier: 3, development: 89, competition: 62, prestige: 64, finances: 62, trophyPower: 55, eligible: continental, marketFloor: 65 },
  { id: 'amsterdam-oranje', name: 'アムステルダム・オラニエ', region: 'オランダ', tier: 3, development: 94, competition: 65, prestige: 67, finances: 61, trophyPower: 65, eligible: continental, marketFloor: 64 },
  { id: 'kanto-orbit', name: '関東オービット', region: '日本', tier: 2, development: 69, competition: 58, prestige: 49, finances: 47, trophyPower: 61, eligible: domestic, marketFloor: 57 },
  { id: 'sao-aurora', name: 'サン・アウローラ', region: 'ブラジル', tier: 2, development: 71, competition: 56, prestige: 51, finances: 48, trophyPower: 58, eligible: domestic, marketFloor: 56 },
  { id: 'dune-royals', name: 'デューン・ロイヤルズ', region: '中東', tier: 2, development: 56, competition: 52, prestige: 57, finances: 99, trophyPower: 69, eligible: domestic, marketFloor: 64 },
  { id: LOWER_LEAGUE_ID, name: 'ハーバー・ローヴァーズ', region: 'イングランド', tier: 1, development: 61, competition: 48, prestige: 29, finances: 22, trophyPower: 44, eligible: domestic, marketFloor: 45 },
]

const clubsById = new Map(CLUBS.map(club => [club.id, club]))
export const getClub = (id: string | null) => id === null ? undefined : clubsById.get(id)
export const clubName = (id: string | null) => getClub(id)?.name ?? '無所属'

export const ACADEMIES = [
  { id: 'elite', name: '名門アカデミー', description: '競争の激しさを受け入れ、強豪のスカウトにアピールする。', development: 87, opportunity: 52, prestige: 83, clubIds: ['munich-alpen', 'rhine-jugend', 'amsterdam-oranje'] },
  { id: 'local', name: '地元アカデミー', description: '出場機会を確保し、国内クラブからプロ契約を目指す。', development: 67, opportunity: 88, prestige: 40, clubIds: ['kanto-orbit', 'sao-aurora', LOWER_LEAGUE_ID] },
  { id: 'abroad', name: '海外挑戦', description: '異なる環境に飛び込み、欧州の育成クラブに挑む。', development: 83, opportunity: 65, prestige: 66, clubIds: ['amsterdam-oranje', 'riviera-azure', LOWER_LEAGUE_ID] },
] as const

export const NATIONALITIES = ['日本', 'スペイン', 'イングランド', 'ドイツ', 'フランス', 'ブラジル', 'オランダ', 'アルゼンチン'] as const
export const HONOR_NAMES = { league: '国内リーグ', cup: '国内カップ', europe: '欧州クラウンリーグ', worldPlayer: '世界最優秀選手賞' } as const
