import { clubName } from '../data/clubs.ts'
import { displaySavedText, RATING_LABELS } from '../data/labels.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { HONOR_NAMES, honorName } from '../data/competitions.ts'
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
  const changes = RATING_KEYS.slice(0, 4).flatMap(key => impact?.[key] ? [`${RATING_LABELS[key]} ${signed(impact[key])}`] : [])
  const heading = card.kind === 'trophy' && card.honor
    ? `${honorName(card.honor, season.clubId)}優勝` : displaySavedText(card.headline)
  const titles = seasonHonors(season).filter(honor => honor !== card.honor &&
    !(card.kind === 'trophy' && heading.startsWith(HONOR_NAMES[honor])) &&
    !(card.kind === 'worldPlayer' && honor === 'worldPlayer'))
  const badges = ACHIEVEMENTS.filter(row => season.spin?.milestones.includes(row.id) && newUnlocks.includes(row.id))
  return (
    <article className={`spin-card${animate ? ' spin-reveal' : ''}`} data-rarity={card.rarity} data-kind={card.kind}
      aria-label={`${season.age}歳のイベント`}>
      <div className="spin-card-icon" aria-hidden="true">{icons[card.kind]}</div>
      <div className="spin-card-text">
        <p className="spin-card-label">{season.age}歳 <span aria-hidden="true">·</span> {season.clubId ? clubName(season.clubId) : 'アカデミー'} <span aria-hidden="true">·</span> {card.rarity} EVENT</p>
        <h2>{heading}</h2>
        <p>{displaySavedText(card.body)}</p>
        {changes.length > 0 && <p className="spin-impact">イベント効果 <strong>{changes.join(' / ')}</strong></p>}
        {(titles.length > 0 || season.international || badges.length > 0) && (
          <ul className="spin-badges" aria-label="今季のタイトルと実績">
            {titles.map(honor => <li key={honor}>{honorName(honor, season.clubId)}</li>)}
            {season.international && <li>代表選出</li>}
            {badges.map(row => <li key={row.id}>実績 <strong>{'secret' in row ? 'シークレット' : row.name}</strong></li>)}
          </ul>
        )}
      </div>
    </article>
  )
}
