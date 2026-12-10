import { useState } from 'react'
import { BALANCE_VERSION } from '../data/balance.ts'
import { CareerHighlights } from '../components/CareerHighlights.tsx'
import { EventVisual } from '../components/EventVisual.tsx'
import { asVisualId, legendFarewell, MOMENT_ART, resultArt } from '../presentation/art.ts'
import { savedHighlights } from '../engine/highlights.ts'
import { RATING_LABELS } from '../data/labels.ts'
import { seasonHonors } from '../engine/competitions.ts'
import { HONOR_NAMES, honorName } from '../data/competitions.ts'
import { ACHIEVEMENTS } from '../data/achievements.ts'
import { OFFICIAL_EVENTS } from '../data/officialEvents.ts'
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
      <header className="panel result-banner">
        <p className="eyebrow">キャリア結果 · {result.age}歳</p>
        <h1 tabIndex={-1}>{profile.name}</h1>
        <p>{profile.nationality} · {profile.position}</p>
        <div className="result-verdict">
          <div className="result-rank" aria-label={`ランク ${result.rank}`}>{result.rank}</div>
          <div>
            <h2 className="result-headline">{result.title}</h2>
            <p><strong>{result.score}点</strong><span className="muted"> / 100</span></p>
          </div>
        </div>
        <p className="eyebrow">マドリード加入 {result.madrid ? 'あり' : 'なし'}</p>
        {animate && <button type="button" className="secondary motion-skip" onClick={onSkip}>演出をスキップ</button>}
      </header>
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
      {legendFarewell(result, lastSeason ?? result.history?.seasons.at(-1)) &&
        <EventVisual visual="retirement" special={MOMENT_ART.farewell} />}
      <CareerHighlights highlights={savedHighlights(result)} result={result} />
      {lastSeason?.spin && <details className="panel final-spin" open={animate || undefined}>
        <summary>最終シーズンの結果</summary>
        <SpinCard season={lastSeason} card={lastSeason.spin.card} newUnlocks={result.newAchievements} animate={animate} result={result} />
        <SpinRatings now={lastSeason.spin.after} spin={lastSeason.spin} animate={animate} />
      </details>}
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
          <button type="button" className="secondary" onClick={openHistory}>全キャリア履歴・詳細記事</button>
          <button type="button" className="primary" onClick={replay}>新しいキャリア</button>
        </div>
      </section>
    </section>
  )
}

const earnedMoment: Readonly<Record<string, string>> = {
  'event-b005': MOMENT_ART.presentation,
  'event-b009': MOMENT_ART.award,
  'event-c008': MOMENT_ART.remontada,
  'event-c022': MOMENT_ART.europe,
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
        const event = earned && !hidden ? OFFICIAL_EVENTS.find(candidate =>
          candidate.outcomes.some(outcome => outcome.effects.achievements?.includes(row.id))) : undefined
        const visual = asVisualId(event?.visualId)
        return (
          <li key={row.id}>
            <p className="eyebrow">{row.category} · {earned ? '獲得済み' : '未獲得'}</p>
            <strong>{achievementName(row)}</strong>
            {!hidden && <p className="muted">{row.condition}</p>}
            {event && visual && <EventVisual visual={resultArt(visual, event.id, event.outcomes.find(outcome =>
              outcome.effects.achievements?.includes(row.id))?.text)} eventId={event.id} special={earnedMoment[row.id]} lazy />}
          </li>
        )
      })}</ul>
    </section>
  )
}

export function Records({ data, openHistory }: { data: SaveData; openHistory: (id: string) => void }) {
  const [currentOnly, setCurrentOnly] = useState(false)
  const records = currentOnly ? data.completed.filter(result => result.balanceVersion === BALANCE_VERSION &&
    result.history?.seasons.every(season => season.balanceVersion === BALANCE_VERSION)) : data.completed
  const best = currentOnly ? records.reduce((top, record) => ({
    ovr: Math.max(top.ovr, record.bestOvr), appearances: Math.max(top.appearances, record.stats.appearances),
    score: Math.max(top.score, record.score),
  }), { ovr: 0, appearances: 0, score: 0 }) : data.best
  return (
    <section className="panel">
      <h1 tabIndex={-1}>キャリア記録</h1>
      <label className="balance-filter">
        <input type="checkbox" checked={currentOnly} onChange={event => setCurrentOnly(event.currentTarget.checked)} />
        調整後に始めたキャリアのみ表示
      </label>
      {records.length === 0 ? <p className="muted">{currentOnly ? '調整後に始めた完走キャリアはまだありません。'
        : '引退まで進めると結果がここに残ります。'}</p> :
        <>
          <dl className="summary-stats">
            <div><dt>完走</dt><dd>{records.length}</dd></div>
            <div><dt>最高{RATING_LABELS.OVR}</dt><dd>{best.ovr}</dd></div>
            <div><dt>最多出場</dt><dd>{best.appearances}</dd></div>
            <div><dt>最高評価点</dt><dd>{best.score}</dd></div>
          </dl>
          <ul className="entry-list">{records.map(result => (
            <li key={result.id}>
              <details className="record">
                <summary><strong>{result.profile.name}</strong> · {result.rank}ランク</summary>
                <p>{result.title} · {result.age}歳で引退 · {result.profile.position}</p>
                <p className="muted">{!result.balanceVersion ? '調整前の記録' :
                  result.history?.seasons.some(season => season.balanceVersion !== result.balanceVersion)
                    ? '調整前のシーズンを含む' : `バランス版 ${result.balanceVersion}`}</p>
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
