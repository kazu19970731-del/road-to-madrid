import { displaySavedText, RATING_LABELS } from '../data/labels.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { HONOR_NAMES, honorName } from '../data/competitions.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { clubName } from '../data/clubs.ts'
import { SpinCard } from '../components/SpinCard.tsx'
import { SpinRatings } from '../components/SpinRatings.tsx'
import { EuroAmount } from '../components/Layout.tsx'
import type { SaveData } from '../storage/save.ts'
import type { CareerResult, Season } from '../types/game.ts'

const visibleAchievements = ACHIEVEMENTS.filter(row => !('secret' in row))
const achievementName = (row: typeof ACHIEVEMENTS[number]) => 'secret' in row ? 'シークレット実績' : row.name

export function CareerResultScreen({ result, unlocked, replay, openCollection, openHistory, lastSeason, animate, onSkip }: {
  result: CareerResult; unlocked: string[]; replay: () => void; openCollection: () => void
  openHistory: () => void; lastSeason?: Season; animate: boolean; onSkip: () => void
}) {
  const { profile, stats, newAchievements } = result
  const newBadges = ACHIEVEMENTS.filter(row => newAchievements.includes(row.id))
  const titles = new Map<string, number>()
  if (result.history) {
    for (const season of result.history.seasons) {
      for (const honor of seasonHonors(season)) {
        const label = honorName(honor, season.clubId)
        titles.set(label, (titles.get(label) ?? 0) + 1)
      }
    }
  } else {
    for (const honor of Object.keys(HONOR_NAMES) as (keyof typeof HONOR_NAMES)[]) {
      if (result.honors[honor]) titles.set(honorName(honor), result.honors[honor])
    }
  }
  const honors = [...titles]
  const reached = visibleAchievements.filter(row => unlocked.includes(row.id)).length
  const suggestedIds = result.madrid ? ['legend', 'world-player', 'europe'] : ['madrid', 'europe', 'international']
  const suggested = [...suggestedIds.flatMap(id => visibleAchievements.filter(row => row.id === id)),
    ...visibleAchievements.filter(row => !suggestedIds.includes(row.id))]
    .filter(row => !unlocked.includes(row.id)).slice(0, 3)
  const goalkeeper = profile.position === 'GK'
  return (
    <section className="flow">
      <div className="panel result-banner">
        <p className="eyebrow">現役引退 <span aria-hidden="true">·</span> {result.age}歳</p>
        <h1 tabIndex={-1}>キャリア結果</h1>
        <div className="result-rank" aria-label={`ランク ${result.rank}`}>{result.rank}</div>
        <h2 className="result-headline">{displaySavedText(result.story?.headline ?? result.title)}</h2>
        {result.story && <p className="career-title">{result.title}</p>}
        <p>{profile.name} · {profile.nationality} · {profile.position}</p>
        <p className="eyebrow">マドリード加入 {result.madrid ? 'あり' : 'なし'}</p>
        <p className="muted">{result.reason}</p>
        <button type="button" className="primary" onClick={replay}>新しいキャリア</button>
        {animate && <button type="button" className="secondary motion-skip" onClick={onSkip}>演出をスキップ</button>}
      </div>
      {lastSeason?.spin && <section className="final-spin" aria-label="最終シーズンの結果">
        <SpinCard season={lastSeason} card={lastSeason.spin.card} newUnlocks={result.newAchievements} animate={animate} />
        <SpinRatings now={lastSeason.spin.after} spin={lastSeason.spin} animate={animate} />
      </section>}
      {result.story && <details className="panel season-details retirement-feature">
        <summary><strong>引退特集を読む</strong></summary>
        <p>{displaySavedText(result.story.feature)}</p>
        <ol className="turning-points" aria-label="キャリアの転機">
          {result.story.turningPoints.map(point => <li key={`${point.age}-${displaySavedText(point.headline)}`}>
            <span className="eyebrow">{point.age}歳</span><strong>{displaySavedText(point.headline)}</strong><p className="muted">{displaySavedText(point.detail)}</p>
          </li>)}
        </ol>
      </details>}
      <div className="panel">
        <h2>通算成績</h2>
        <dl className="summary-stats">
          <div><dt>最高{RATING_LABELS.OVR}</dt><dd>{result.bestOvr}</dd></div>
          <div><dt>プロ在籍年数</dt><dd>{stats.seasons}</dd></div>
          <div><dt>出場</dt><dd>{stats.appearances}</dd></div>
          {!goalkeeper && <div><dt>得点</dt><dd>{stats.goals}</dd></div>}
          {!goalkeeper && <div><dt>アシスト</dt><dd>{stats.assists}</dd></div>}
          {goalkeeper && <div><dt>セーブ</dt><dd>{stats.saves}</dd></div>}
          {(goalkeeper || profile.position === 'CB' || profile.position === 'SB') &&
            <div><dt>無失点試合</dt><dd>{stats.cleanSheets}</dd></div>}
          <div><dt>代表選出年数</dt><dd>{stats.internationals}</dd></div>
          <div><dt>生涯年俸</dt><dd><EuroAmount millions={result.earnings} /></dd></div>
        </dl>
      </div>
      <div className="panel">
        <h2>所属クラブ履歴</h2>
        {result.clubs.length ? <ul className="entry-list">{result.clubs.map(spell =>
          <li key={spell.from}><strong>{clubName(spell.clubId)}</strong><p>{spell.from === spell.to ? `${spell.from}歳` : `${spell.from}〜${spell.to}歳`}</p></li>)}</ul>
          : <p className="muted">プロクラブ在籍なし</p>}
      </div>
      {result.madrid && <div className="panel">
        <h2>マドリードでの評価</h2>
        <p className="positive">{result.madrid.role}</p>
        <p>{result.madrid.seasons}シーズン · {result.madrid.appearances}試合 · クラブ内評価 {result.madrid.rating}</p>
        <p>{honorName('europe')}優勝 {result.madrid.europe}回 · 世界最優秀選手賞 {result.madrid.awards}回</p>
      </div>}
      <div className="panel">
        <h2>通算タイトル・個人賞</h2>
        {honors.length > 0 ? <ul className="entry-list">{honors.map(([name, count]) =>
          <li key={name}>{name} · {count}回</li>)}</ul>
          : <p className="muted">獲得なし</p>}
      </div>
      <section className="panel replay-panel" aria-labelledby="next-career">
        <h2 id="next-career">コレクションの進捗</h2>
        <p>通常実績 {reached} / {visibleAchievements.length}</p>
        <progress aria-label="コレクション進捗" value={reached} max={visibleAchievements.length} />
        <h3>今回の新規実績</h3>
        {newBadges.length ? <ul className="entry-list">{newBadges.map(row =>
          <li key={row.id}>{achievementName(row)}</li>)}</ul> : <p className="muted">今回は新規解放なし</p>}
        {suggested.length > 0 && (
          <>
            <h3>次に目指せる実績</h3>
            <ul className="entry-list">{suggested.map(row =>
              <li key={row.id}><strong>{achievementName(row)}</strong><p className="muted">{row.condition}</p></li>)}</ul>
          </>
        )}
        <div className="actions">
          <button type="button" className="secondary" onClick={openCollection}>コレクションを見る</button>
          <button type="button" className="secondary" onClick={openHistory}>シーズン履歴</button>
        </div>
      </section>
    </section>
  )
}

export function Collection({ unlocked }: { unlocked: string[] }) {
  const count = visibleAchievements.filter(row => unlocked.includes(row.id)).length
  return (
    <section className="panel">
      <h1 tabIndex={-1}>コレクション</h1>
      <p>通常実績 {count} / {visibleAchievements.length}</p>
      <ul className="entry-list">{ACHIEVEMENTS.map(row => {
        const earned = unlocked.includes(row.id)
        const hidden = 'secret' in row
        return (
          <li key={row.id}>
            <p className="eyebrow">{row.category} · {earned ? '獲得済み' : '未獲得'}</p>
            <strong>{achievementName(row)}</strong>
            {!hidden && <p className="muted">{row.condition}</p>}
          </li>
        )
      })}</ul>
    </section>
  )
}

export function Records({ data, openHistory }: { data: SaveData; openHistory: (id: string) => void }) {
  return (
    <section className="panel">
      <h1 tabIndex={-1}>キャリア記録</h1>
      {data.completed.length === 0 ? <p className="muted">引退まで進めると結果がここに残ります。</p> :
        <>
          <dl className="summary-stats">
            <div><dt>完走</dt><dd>{data.completed.length}</dd></div>
            <div><dt>最高{RATING_LABELS.OVR}</dt><dd>{data.best.ovr}</dd></div>
            <div><dt>最多出場</dt><dd>{data.best.appearances}</dd></div>
            <div><dt>最高評価点</dt><dd>{data.best.score}</dd></div>
          </dl>
          <ul className="entry-list">{data.completed.map(result => (
            <li key={result.id}>
              <details className="record">
                <summary><strong>{result.profile.name}</strong> · {result.rank}ランク</summary>
                <p>{result.title} · {result.age}歳で引退 · {result.profile.position}</p>
                <p>{result.stats.appearances}試合 · 最高{RATING_LABELS.OVR} {result.bestOvr} · 評価点 {result.score}</p>
                {result.clubs.length > 0 && <p>{result.clubs.map(club => clubName(club.clubId)).join(' → ')}</p>}
                {result.history && <button type="button" className="secondary" onClick={() => openHistory(result.id)}>シーズン履歴</button>}
              </details>
            </li>
          ))}</ul>
        </>}
    </section>
  )
}
