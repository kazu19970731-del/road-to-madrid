import { ACHIEVEMENTS } from '../data/achievements.ts'
import { clubName, HONOR_NAMES } from '../data/clubs.ts'
import { EuroAmount } from '../components/Layout.tsx'
import type { SaveData } from '../storage/save.ts'
import type { CareerResult } from '../types/game.ts'

export function CareerResultScreen({ result, replay }: { result: CareerResult; replay: () => void }) {
  const { profile, stats, newAchievements } = result
  const newBadges = ACHIEVEMENTS.filter(row => newAchievements.includes(row.id))
  const honors = Object.entries(result.honors).filter(([, count]) => count > 0)
  return (
    <section className="flow">
      <div className="panel result-banner">
        <p className="eyebrow">現役引退 <span aria-hidden="true">·</span> {result.age}歳</p>
        <h1 tabIndex={-1}>キャリア結果</h1>
        <div className="result-rank" aria-label={`ランク ${result.rank}`}>{result.rank}</div>
        <h2>{result.title}</h2>
        <p>{profile.name} · {profile.nationality} · {profile.position}</p>
        <p className="muted">{result.reason}</p>
      </div>
      <div className="panel">
        <h2>通算成績</h2>
        <dl className="summary-stats">
          <div><dt>最高OVR</dt><dd>{result.bestOvr}</dd></div>
          <div><dt>プロ在籍年数</dt><dd>{stats.seasons}</dd></div>
          <div><dt>出場</dt><dd>{stats.appearances}</dd></div>
          <div><dt>得点</dt><dd>{stats.goals}</dd></div>
          <div><dt>アシスト</dt><dd>{stats.assists}</dd></div>
          {profile.position === 'GK' && <div><dt>セーブ</dt><dd>{stats.saves}</dd></div>}
          {stats.cleanSheets > 0 && <div><dt>無失点試合</dt><dd>{stats.cleanSheets}</dd></div>}
          <div><dt>代表選出年数</dt><dd>{stats.internationals}</dd></div>
          <div><dt>年俸の合計</dt><dd><EuroAmount millions={result.earnings} /></dd></div>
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
        <p>欧州優勝 {result.madrid.europe}回 · 世界最優秀選手賞 {result.madrid.awards}回</p>
      </div>}
      <div className="panel">
        <h2>獲得タイトル・個人賞</h2>
        {honors.length > 0 ? <ul className="entry-list">{honors.map(([name, count]) =>
          <li key={name}>{HONOR_NAMES[name as keyof typeof HONOR_NAMES]} · {count}回</li>)}</ul>
          : <p className="muted">獲得なし</p>}
      </div>
      {newBadges.length > 0 && <div className="panel">
        <h2>新規実績</h2>
        <ul className="entry-list">{newBadges.map(badge => <li key={badge.id}>{badge.name}</li>)}</ul>
      </div>}
      <button type="button" className="primary" onClick={replay}>新しいキャリア</button>
    </section>
  )
}

export function Collection({ unlocked }: { unlocked: string[] }) {
  const visible = ACHIEVEMENTS.filter(row => !('secret' in row))
  const count = visible.filter(row => unlocked.includes(row.id)).length
  return (
    <section className="panel">
      <h1 tabIndex={-1}>コレクション</h1>
      <p>通常実績 {count} / {visible.length}</p>
      <ul className="entry-list">{ACHIEVEMENTS.map(row => {
        const earned = unlocked.includes(row.id)
        const hidden = 'secret' in row && !earned
        return (
          <li key={row.id}>
            <p className="eyebrow">{row.category} · {earned ? '獲得済み' : '未獲得'}</p>
            <strong>{hidden ? 'シークレット実績' : row.name}</strong>
            {!hidden && <p className="muted">{row.condition}</p>}
          </li>
        )
      })}</ul>
    </section>
  )
}

export function Records({ data }: { data: SaveData }) {
  return (
    <section className="panel">
      <h1 tabIndex={-1}>キャリア記録</h1>
      {data.completed.length === 0 ? <p className="muted">引退まで進めると結果がここに残ります。</p> :
        <>
          <dl className="summary-stats">
            <div><dt>完走</dt><dd>{data.completed.length}</dd></div>
            <div><dt>最高OVR</dt><dd>{data.best.ovr}</dd></div>
            <div><dt>最多出場</dt><dd>{data.best.appearances}</dd></div>
            <div><dt>最高評価点</dt><dd>{data.best.score}</dd></div>
          </dl>
          <ul className="entry-list">{data.completed.map(result => (
            <li key={result.id}>
              <details className="record">
                <summary><strong>{result.profile.name}</strong> · {result.rank}ランク</summary>
                <p>{result.title} · {result.age}歳で引退 · {result.profile.position}</p>
                <p>{result.stats.appearances}試合 · 最高OVR {result.bestOvr} · 評価点 {result.score}</p>
                {result.clubs.length > 0 && <p>{result.clubs.map(club => clubName(club.clubId)).join(' → ')}</p>}
              </details>
            </li>
          ))}</ul>
        </>}
    </section>
  )
}
