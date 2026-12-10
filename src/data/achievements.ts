import officialTitles from './official-events/achievementCatalog.json' with { type: 'json' }
import { clubName, MADRID_ID } from './clubs.ts'
import { HONOR_NAMES } from './competitions.ts'
import { BALANCE as B } from './balance.ts'

export const ACHIEVEMENTS = [
  { id: 'professional', name: '夢への第一歩', category: 'キャリア称号', condition: 'プロ契約を結ぶか、下部リーグで再出発する。' },
  { id: 'comeback', name: '遠回りのデビュー', category: 'キャリア称号', condition: '最初のプロ契約を逃し、下部リーグから再挑戦する。' },
  { id: 'madrid', name: 'マドリードへの道', category: 'クラブ', condition: `${clubName(MADRID_ID)}でシーズンを迎える。` },
  { id: 'legend', name: 'コロナの伝説', category: 'クラブ', condition: `マドリードで5シーズン・150試合以上。欧州優勝2回か在籍中の世界最優秀選手賞に加え、クラブ評価${B.result.legendRating}以上。` },
  { id: 'europe', name: '欧州の頂点', category: 'トロフィー・個人賞', condition: `${HONOR_NAMES.europe}で優勝する。` },
  { id: 'world-player', name: '世界の頂点', category: 'トロフィー・個人賞', condition: '世界最優秀選手賞を受賞する。' },
  { id: 'international', name: '国を背負って', category: '国籍', condition: '代表に選出される。' },
  { id: 'goalkeeper', name: 'ゴールを守る者', category: 'ポジション', condition: 'ゴールキーパーとしてプロで通算100試合に出場する。' },
  { id: 'veteran', name: '長い旅路', category: 'キャリア称号', condition: '39歳以降まで現役を続ける。' },
  { id: 'unfinished-talent', name: '残された可能性', category: 'キャリア称号', condition: '大きな潜在能力を持ちながら、若くしてキャリアを終える。' },
  { id: 'phoenix', name: '再びピッチへ', category: 'キャリア称号', condition: '長期離脱から出場を取り戻し、不死鳥の称号で引退する。' },
  { id: 'late-bloom', name: '遅れてきた春', category: '特殊イベント', condition: '遅れてやってきたブレイクか、晩年の覚醒を経験する。' },
  { id: 'number-seven', name: '継承された7番', category: '特殊イベント', condition: 'マドリードで背番号7を継承する。', secret: true },
  ...officialTitles,
] as const
