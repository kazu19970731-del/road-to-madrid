import type { CSSProperties } from 'react'
import { RATING_LABELS } from '../data/labels.ts'
import { ratingDelta, revealedRating } from '../presentation/spin.ts'
import { RATING_KEYS, type RatingKey, type RatingSnapshot, type SpinResult } from '../types/game.ts'

export const signed = (value: number) => value > 0 ? `+${value}` : value < 0 ? `−${-value}` : '±0'
const valueClass = (value: number) => value > 0 ? 'positive' : value < 0 ? 'negative' : 'muted'

export function SpinRatings({ now, spin, animate, keys = RATING_KEYS, progress = 1, gauges = false }: { now: RatingSnapshot; spin?: SpinResult; animate: boolean; keys?: readonly RatingKey[]; progress?: number; gauges?: boolean }) {
  const after = spin?.after ?? now
  const changeRows = keys.map(key => ({ key, ...ratingDelta(key, after, spin) }))
  const hasEventChanges = changeRows.some(row => row.event !== 0)
  const gauge = {
    '--growth-from': (spin?.before.OVR ?? after.OVR) / 99,
    '--growth-to': after.OVR / 99,
  } as CSSProperties
  return <div className={animate ? 'ratings-board ratings-fresh' : 'ratings-board'}>
    {keys.includes('OVR') && <div className="growth-track" role="meter" aria-label="総合能力の成長ゲージ"
      aria-valuemin={1} aria-valuemax={99} aria-valuenow={after.OVR} style={gauge}>
      <span aria-hidden="true" />
    </div>}
    <dl className="spin-stats" aria-label="選手能力">
      {changeRows.map(({ key, total }, index) => {
        const value = spin ? revealedRating(spin.before[key], now[key], progress) : now[key]
        return <div key={key} data-growth={animate && gauges && total >= 4 ? 'surge' : undefined}
          className={keys === RATING_KEYS && index < 4 ? 'spin-stat feature-stat' : 'spin-stat'}>
          <dt>{RATING_LABELS[key]}</dt>
          <dd>
            <strong>{value}</strong>
            {spin && <span className={`stat-delta ${valueClass(total)}`} data-visible={progress >= .22}>
              <span className="screen-reader">シーズン合計 </span>{signed(total)}
            </span>}
          </dd>
          {gauges && <meter min={0} max={99} value={value} aria-label={`${RATING_LABELS[key]}のゲージ`} />}
        </div>
      })}
    </dl>
    {hasEventChanges && <details className="ratings-breakdown">
      <summary>変動の内訳</summary>
      <dl>
        {changeRows.filter(row => row.event !== 0).map(({ key, event, ordinary }) => <div key={key}>
          <dt>{RATING_LABELS[key]}</dt>
          <dd>通常 <span className={valueClass(ordinary)}>{signed(ordinary)}</span></dd>
          <dd>イベント <span className={valueClass(event)}>{signed(event)}</span></dd>
        </div>)}
      </dl>
    </details>}
  </div>
}
