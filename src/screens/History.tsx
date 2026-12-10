import { EventVisual } from '../components/EventVisual.tsx'
import { asVisualId, legendFarewell, madridDebut, momentArt, MOMENT_ART, resultArt, spinCardArt } from '../presentation/art.ts'
import { OFFICIAL_EVENTS } from '../data/officialEvents.ts'
import { displaySavedText, RATING_LABELS } from '../data/labels.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { COMPETITIONS } from '../types/game.ts'
import { honorName } from '../data/competitions.ts'
import { clubName } from '../data/clubs.ts'
import type { CareerHistory, CareerResult, CareerStory, Profile } from '../types/game.ts'

function HistoryArticle({ article, shownEvent }: {
  article: CareerHistory['news'][number]; shownEvent?: string
}) {
  const event = OFFICIAL_EVENTS.find(row => row.headline === article.headline)
  const outcome = event?.outcomes.find(row => article.body.includes(row.text))
  const visual = asVisualId(event?.visualId)
  return <article className="history-story">
    <h2>{displaySavedText(article.headline)}</h2>
    {event && outcome && visual && event.id !== shownEvent &&
      <EventVisual visual={resultArt(visual, event.id, outcome.text)} eventId={event.id} lazy />}
    <p>{displaySavedText(article.body)}</p>
  </article>
}

export function HistoryScreen({ history, profile, story, result, back }: { history?: CareerHistory; profile?: Profile; story?: CareerStory; result?: CareerResult; back: () => void }) {
  return (
    <section className="panel">
      <h1 tabIndex={-1}>シーズン履歴</h1>
      {profile && <p>{profile.name} · {profile.position}</p>}
      {story && <details className="record"><summary>引退時の記事</summary>
        <h2>{displaySavedText(story.headline)}</h2>
        <EventVisual visual="retirement" special={legendFarewell(result, history?.seasons.at(-1)) ? MOMENT_ART.farewell : undefined} lazy />
        <p>{displaySavedText(story.feature)}</p>
        <ol>{story.turningPoints.map(point => <li key={`${point.age}-${point.headline}`}>
          <strong>{point.age}歳 · {displaySavedText(point.headline)}</strong><p>{displaySavedText(point.detail)}</p>
        </li>)}</ol>
      </details>}
      {history?.seasons.length ? <ol className="entry-list">
        {[...history.seasons].reverse().map(season => {
          const honors = seasonHonors(season)
          const articles = history.news.filter(article => article.age === season.age)
          return <li key={season.age}>
            <details className="record">
              <summary>{season.age}歳 · {season.clubId ? clubName(season.clubId) : 'アカデミー'}
                {season.spin && <strong> · {displaySavedText(season.spin.card.headline)}</strong>}
              </summary>
              {season.spin && <EventVisual visual={spinCardArt(season.spin.card)} eventId={season.spin.card.eventId} special={momentArt(season.spin.card, season, result)} lazy />}
              {madridDebut(season, history.seasons) && <figure>
                <EventVisual visual="madrid" special={MOMENT_ART.debut} lazy />
                <figcaption>マドリードでの初出場シーズン</figcaption>
              </figure>}
              <p>{RATING_LABELS.OVR} {season.ovrStart} → {season.ovr} · {RATING_LABELS.POT} {season.pot} · {RATING_LABELS.CON} {season.condition}</p>
              {season.clubId && <p>{season.appearances}試合 · {season.goals}得点 · {season.assists}アシスト
                {profile?.position === 'GK' && ` · ${season.saves}セーブ`}</p>}
              {honors.length > 0 && <p className="positive">この年の獲得 · {honors.map(honor => honorName(honor, season.clubId)).join(' / ')}</p>}
              {season.competitions && COMPETITIONS.filter(id => season.eligible.includes(id)).map(id => {
                const competition = season.competitions?.[id]
                return <p key={id}>{honorName(id, season.clubId)} · {competition?.entered
                  ? `大会出場 ${competition.appearances}試合${competition.won && !competition.contributed ? '（クラブ優勝、個人の獲得条件は未達）' : ''}`
                  : 'クラブ不出場'}</p>
              })}
              {season.international && <p>代表選出</p>}
              {season.injury !== 'none' && <p className="negative">{season.injury === 'major' ? '長期離脱' : '負傷'}</p>}
              {articles.map((article, index) => <HistoryArticle key={index} article={article} shownEvent={season.spin?.card.eventId} />)}
            </details>
          </li>
        })}
      </ol> : <p className="muted">表示できるシーズン履歴はありません。</p>}
      {history?.news.filter(article => !history.seasons.some(season => season.age === article.age)).map((article, index) =>
        <details className="record" key={index}><summary>{article.age}歳 · {displaySavedText(article.headline)}</summary><HistoryArticle article={article} /></details>)}
      <button type="button" className="secondary" onClick={back}>戻る</button>
    </section>
  )
}
