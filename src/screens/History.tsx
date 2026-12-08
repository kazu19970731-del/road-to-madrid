import { clubName, HONOR_NAMES } from '../data/clubs.ts'
import type { CareerHistory, Profile } from '../types/game.ts'

export function HistoryScreen({ history, profile, back }: { history?: CareerHistory; profile?: Profile; back: () => void }) {
  return (
    <section className="panel">
      <h1 tabIndex={-1}>シーズン履歴</h1>
      {profile && <p>{profile.name} · {profile.position}</p>}
      {history?.seasons.length ? <ol className="entry-list">
        {[...history.seasons].reverse().map(season => {
          const articles = history.news.filter(article => article.age === season.age)
          return <li key={season.age}>
            <details className="record">
              <summary>{season.age}歳 · {season.clubId ? clubName(season.clubId) : 'アカデミー'}
                {season.spin && <strong> · {season.spin.card.headline}</strong>}
              </summary>
              <p>OVR {season.ovrStart} → {season.ovr} · POT {season.pot} · CON {season.condition}</p>
              {season.clubId && <p>{season.appearances}試合 · {season.goals}得点 · {season.assists}アシスト
                {profile?.position === 'GK' && ` · ${season.saves}セーブ`}</p>}
              {season.honors.length > 0 && <p className="positive">{season.honors.map(honor => HONOR_NAMES[honor]).join(' / ')}</p>}
              {season.international && <p>代表選出</p>}
              {season.injury !== 'none' && <p className="negative">{season.injury === 'major' ? '長期離脱' : '負傷'}</p>}
              {articles.map((article, index) => <article className="history-story" key={index}><h2>{article.headline}</h2><p>{article.body}</p></article>)}
            </details>
          </li>
        })}
      </ol> : <p className="muted">表示できるシーズン履歴はありません。</p>}
      {history?.news.filter(article => !history.seasons.some(season => season.age === article.age)).map((article, index) =>
        <details className="record" key={index}><summary>{article.age}歳 · {article.headline}</summary><p>{article.body}</p></details>)}
      <button type="button" className="secondary" onClick={back}>戻る</button>
    </section>
  )
}
