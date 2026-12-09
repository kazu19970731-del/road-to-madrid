import { clubName, MADRID_ID } from '../data/clubs.ts'
import { displaySavedText } from '../data/labels.ts'
import { asVisualId, legendFarewell, momentArt, MOMENT_ART, resultArt } from '../presentation/art.ts'
import { seasonHonors } from '../engine/competitions.ts'
import type { CareerHighlight, CareerResult } from '../types/game.ts'
import { EventVisual } from './EventVisual.tsx'

export function CareerHighlights({ highlights, result }: { highlights: readonly CareerHighlight[]; result: CareerResult }) {
  return <section className="career-highlights" aria-label="キャリアハイライト">
    <h2>キャリアハイライト</h2>
    {!highlights.length && <p className="muted">このキャリアの年別記録はありません。</p>}
    {highlights.length > 0 && <ol className="highlight-list">
      {highlights.map((highlight, index) => {
        const season = result.history?.seasons.find(row => row.age === highlight.age && row.clubId === highlight.clubId)
        const special = season && (momentArt({ kind: 'event', ...highlight, body: highlight.summary }, season, result) ??
          (highlight.id === 'retirement' && legendFarewell(result, season) ? MOMENT_ART.farewell :
            highlight.id === `move-${season.age}` && highlight.visualId === 'madrid' && season.clubId === MADRID_ID ? MOMENT_ART.presentation :
            highlight.id === `honor-worldPlayer-${season.age}` && seasonHonors(season).includes('worldPlayer') ? MOMENT_ART.award :
            highlight.id === `honor-europe-${season.age}` && season.clubId === MADRID_ID && seasonHonors(season).includes('europe') ? MOMENT_ART.europe : undefined))
        return <li key={highlight.id} className={index === 0 ? 'highlight-lead' : 'highlight-sub'}
        data-rarity={highlight.rarity}>
        <EventVisual visual={resultArt(asVisualId(highlight.visualId) ?? 'match', highlight.eventId, highlight.summary)} eventId={highlight.eventId} special={special} />
        <div>
          <p className="highlight-meta">
            <strong>{highlight.rarity}</strong> · {highlight.age}歳 · {highlight.clubId ? clubName(highlight.clubId) : '所属クラブなし'}
          </p>
          <h3>{displaySavedText(highlight.headline)}</h3>
          <p>{displaySavedText(highlight.summary)}</p>
          <p className="highlight-detail">{displaySavedText(highlight.detail)}</p>
        </div>
      </li> })}
    </ol>}
  </section>
}
