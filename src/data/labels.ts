import type { RatingKey } from '../types/game.ts'
import { HONOR_NAMES } from './competitions.ts'

export const RATING_LABELS: Record<RatingKey, string> = {
  OVR: '総合能力', POT: 'ポテンシャル', REP: '知名度', CON: 'コンディション',
  TEC: 'テクニック', SPD: 'スピード', PHY: 'フィジカル', IQ: 'サッカーIQ', MEN: 'メンタル',
}

export function displaySavedText(text: string): string {
  return text.replaceAll('欧州クラウンリーグ', HONOR_NAMES.europe).replaceAll(/\bTier\b/g, 'クラブ格')
    .replaceAll(/(?<![A-Za-z])(?:OVR|POT|REP|CON|TEC|SPD|PHY|MEN|(?<!サッカー)IQ)(?![A-Za-z])/g,
      key => RATING_LABELS[key as RatingKey])
}
