import type { CSSProperties } from 'react'
import { clubName } from '../data/clubs.ts'
import { displaySavedText, RATING_LABELS } from '../data/labels.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { HONOR_NAMES, honorName } from '../data/competitions.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { RATING_KEYS, type CareerResult, type Season, type SpinCard as Card } from '../types/game.ts'
import { momentArt, spinCardArt } from '../presentation/art.ts'
import { revealStyle } from '../presentation/spin.ts'
import { EventVisual } from './EventVisual.tsx'
import { signed } from './SpinRatings.tsx'

export function SpinCard({ season, card, newUnlocks, animate = false, result, duration, cinematic = false, openArt }: {
  season: Season; card: Card; newUnlocks: readonly string[]; animate?: boolean; result?: CareerResult; duration?: number; cinematic?: boolean; openArt?: () => void
}) {
  const style = revealStyle(card, season)
  const visual = spinCardArt(card)
  const impact = card.kind === 'event' || card.eventId ? season.spin?.eventChanges : undefined
  const changes = RATING_KEYS.slice(0, 4).flatMap(key => impact?.[key] ? [`${RATING_LABELS[key]} ${signed(impact[key])}`] : [])
  const heading = card.kind === 'trophy' && card.honor
    ? `${honorName(card.honor, season.clubId)}優勝` : displaySavedText(card.headline)
  const body = displaySavedText(card.body)
  const sentences = body.match(/[^。！？]+[。！？]*/g) ?? [body]
  const titleInHeading = card.eventId ? undefined : card.honor
  const titles = seasonHonors(season).filter(honor => honor !== titleInHeading &&
    !(card.kind === 'trophy' && heading.startsWith(HONOR_NAMES[honor])) &&
    !(card.kind === 'worldPlayer' && honor === 'worldPlayer' && !card.eventId))
  const badges = ACHIEVEMENTS.filter(row => season.spin?.milestones.includes(row.id) &&
    (newUnlocks.includes(row.id) || row.id.startsWith('event-')))
  const firstMadrid = card.kind !== 'madrid' && season.spin?.milestones.includes('madrid')
  const injured = Boolean(card.eventId) && season.injury !== 'none'
  const visualArt = <EventVisual visual={visual} eventId={card.eventId} special={momentArt(card, season, result)} />
  return (
    <article className={`spin-card${cinematic ? ' spin-card-wide' : ''}${animate ? ' spin-reveal' : ''}`} data-rarity={card.rarity} data-kind={card.kind}
      data-event={card.eventId} data-visual={visual} data-animation={style.animation}
      data-tone={style.tone} data-treatment={style.treatment}
      style={{ '--reveal-time': `${duration ?? style.duration}ms` } as CSSProperties}
      aria-label={`${season.age}歳のイベント`}>
      {openArt ? <button type="button" className="event-thumbnail" onClick={event => { event.stopPropagation(); openArt() }}
        aria-label={`${heading}の画像と詳細を拡大`}>{visualArt}<span aria-hidden="true">⤢</span></button> : visualArt}
      <div className="spin-card-text">
        <p className="spin-card-label">{season.age}歳 <span aria-hidden="true">·</span> {season.clubId ? clubName(season.clubId) : 'アカデミー'} <span aria-hidden="true">·</span> {card.rarity} EVENT</p>
        <h2>{heading}</h2>
        <p>{cinematic ? sentences.slice(0, 2).join('') : body}</p>
        {cinematic && sentences.length > 2 && <details className="event-more">
          <summary>イベント詳細</summary><p>{sentences.slice(2).join('')}</p>
        </details>}
        {changes.length > 0 && <p className="spin-impact">イベント効果 <strong>{changes.join(' / ')}</strong></p>}
        {(titles.length > 0 || season.international || badges.length > 0 || firstMadrid || injured) && (
          <ul className="spin-badges" aria-label="今季のタイトルと実績">
            {titles.map(honor => <li key={honor}>{honorName(honor, season.clubId)}</li>)}
            {season.international && <li>代表選出</li>}
            {firstMadrid && <li>マドリード加入</li>}
            {injured && <li>{season.injury === 'major' ? '長期離脱' : '負傷'}</li>}
            {badges.map(row => <li key={row.id}>実績 <strong>{'secret' in row ? 'シークレット' : row.name}</strong></li>)}
          </ul>
        )}
      </div>
    </article>
  )
}
