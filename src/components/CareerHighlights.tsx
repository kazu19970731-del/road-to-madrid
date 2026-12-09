import { clubName } from '../data/clubs.ts'
import { displaySavedText } from '../data/labels.ts'
import { asVisualId, resultArt } from '../presentation/art.ts'
import type { CareerHighlight } from '../types/game.ts'
import { EventVisual } from './EventVisual.tsx'

export function CareerHighlights({ highlights }: { highlights: readonly CareerHighlight[] }) {
  return <section className="career-highlights" aria-label="キャリアハイライト">
    <h2>キャリアハイライト</h2>
    {!highlights.length && <p className="muted">このキャリアの年別記録はありません。</p>}
    {highlights.length > 0 && <ol className="highlight-list">
      {highlights.map((highlight, index) => <li key={highlight.id} className={index === 0 ? 'highlight-lead' : 'highlight-sub'}
        data-rarity={highlight.rarity}>
        <EventVisual visual={resultArt(asVisualId(highlight.visualId) ?? 'match', highlight.eventId, highlight.summary)} eventId={highlight.eventId} />
        <div>
          <p className="highlight-meta">
            <strong>{highlight.rarity}</strong> · {highlight.age}歳 · {highlight.clubId ? clubName(highlight.clubId) : '所属クラブなし'}
          </p>
          <h3>{displaySavedText(highlight.headline)}</h3>
          <p>{displaySavedText(highlight.summary)}</p>
          <p className="highlight-detail">{displaySavedText(highlight.detail)}</p>
        </div>
      </li>)}
    </ol>}
  </section>
}
