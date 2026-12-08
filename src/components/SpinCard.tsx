import { HONOR_NAMES } from '../data/clubs.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { RATING_KEYS, type Season, type SpinCard as Card } from '../types/game.ts'

const icons: Record<Card['kind'], string> = {
  normal: '↗', event: '✧', injury: '＋', contract: '✓', madrid: '♛', worldPlayer: '★', trophy: '◆',
}
const signed = (value: number) => value > 0 ? `+${value}` : String(value)

export function SpinCard({ season, card, newUnlocks, animate = false }: {
  season: Season; card: Card; newUnlocks: readonly string[]; animate?: boolean
}) {
  const impact = card.kind === 'event' ? season.spin?.eventChanges : undefined
  const changes = RATING_KEYS.slice(0, 4).flatMap(key => impact?.[key] ? [`${key} ${signed(impact[key])}`] : [])
  const titles = season.honors.filter(honor => HONOR_NAMES[honor] !== card.headline &&
    `${HONOR_NAMES[honor]}優勝` !== card.headline &&
    !(honor === 'europe' && card.kind === 'trophy' && card.rarity === 'SSR'))
  const badges = ACHIEVEMENTS.filter(row => season.spin?.milestones.includes(row.id) && newUnlocks.includes(row.id))
  return (
    <article className={`spin-card${animate ? ' spin-reveal' : ''}`} data-rarity={card.rarity} data-kind={card.kind}
      aria-label={`${season.age}歳のイベント`}>
      <div className="spin-card-icon" aria-hidden="true">{icons[card.kind]}</div>
      <div className="spin-card-text">
        <p className="spin-card-label">{season.age}歳 <span aria-hidden="true">·</span> {card.rarity} EVENT</p>
        <h2>{card.headline}</h2>
        <p>{card.body}</p>
        {changes.length > 0 && <p className="spin-impact">イベント効果 <strong>{changes.join(' / ')}</strong></p>}
        {(titles.length > 0 || season.international || badges.length > 0) && (
          <ul className="spin-badges" aria-label="今季のタイトルと実績">
            {titles.map(honor => <li key={honor}>{HONOR_NAMES[honor]}</li>)}
            {season.international && <li>代表選出</li>}
            {badges.map(row => <li key={row.id}>実績 <strong>{'secret' in row ? 'シークレット' : row.name}</strong></li>)}
          </ul>
        )}
      </div>
    </article>
  )
}
