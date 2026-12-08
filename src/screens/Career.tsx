import { useState } from 'react'
import { STAGES } from '../data/balance.ts'
import { clubName, HONOR_NAMES } from '../data/clubs.ts'
import { EuroAmount, POSITIONS_LABEL, StageHeader } from '../components/Layout.tsx'
import { SKILLS, type Career, type Choice, type Season } from '../types/game.ts'
import { isDecisionStage } from '../engine/career.ts'
import { careerStats } from '../engine/result.ts'

const SKILL_NAMES = { TEC: 'テクニック', SPD: 'スピード', PHY: 'フィジカル', IQ: 'サッカーIQ', MEN: 'メンタリティ' }
const CONTRACT_NEWS = {
  pending: '', direct: '18歳でプロ契約を結んだ。',
  comeback: '最初のプロ契約を逃したが、下部リーグのトライアウトに合格した。',
  none: 'プロ契約を逃し、下部リーグでの再挑戦にも届かなかった。',
}

function Skills({ career }: { career: Career }) {
  const { player } = career
  return (
    <dl className="ability-list">
      {SKILLS.map(skill => <div key={skill}><dt>{skill} <small>{SKILL_NAMES[skill]}</small></dt><dd>{player.skills[skill]}</dd></div>)}
      <div><dt>REP <small>知名度</small></dt><dd>{player.rep}</dd></div>
      <div><dt>CON <small>コンディション</small></dt><dd>{player.con}</dd></div>
    </dl>
  )
}

function Talent({ career, next }: { career: Career; next: () => void }) {
  const [skipMotion, setSkipMotion] = useState(false)
  return (
    <section className="panel">
      <h1 tabIndex={-1}>才能抽選</h1>
      <div className={skipMotion ? 'talent-card' : 'talent-card reveal'} data-rarity={career.player.rarity}>
        <span className="jersey" aria-hidden="true">{career.player.position}</span>
        <div><strong className="talent-rarity">{career.player.rarity}</strong><p>{career.player.nationality} · {POSITIONS_LABEL[career.player.position]}</p></div>
      </div>
      <Skills career={career} />
      <div className="actions">
        <button className="primary" type="button" onClick={next}>育成の進路へ</button>
        {!skipMotion && <button className="secondary motion-skip" type="button" onClick={() => setSkipMotion(true)}>演出をスキップ</button>}
      </div>
    </section>
  )
}

function ChoiceCard({ choice, choose, academy }: { choice: Choice; choose: (id: string) => void; academy: boolean }) {
  return (
    <article className="choice-card">
      <h2>{choice.name}</h2>
      <p>{choice.description}</p>
      <dl className="choice-stats">
        <div><dt>出場機会</dt><dd>{choice.opportunity}<small>/100</small></dd></div>
        <div><dt>育成環境</dt><dd>{choice.development}<small>/100</small></dd></div>
        <div><dt>名声</dt><dd>{choice.prestige}<small>/100</small></dd></div>
        {!academy && <div><dt>年俸</dt><dd><EuroAmount millions={choice.salary} /></dd></div>}
      </dl>
      <button className="primary" type="button" onClick={() => choose(choice.id)} aria-label={`${choice.name}を選ぶ`}>この進路を選ぶ</button>
    </article>
  )
}

function Ready({ career, play }: { career: Career; play: (choice?: string) => void }) {
  const stage = STAGES[career.stage]
  if (isDecisionStage(career.stage)) {
    const question = career.stage === 2 ? '育成の進路を選ぶ'
      : career.stage === 4 ? '移籍か残留か' : 'キャリア最大の決断'
    return (
      <section className="flow">
        <div>
          <p className="eyebrow">意思決定 {career.decisions.length + 1} / 3</p>
          <h1 tabIndex={-1}>{question}</h1>
          <p className="muted">{stage.ages}の進路を決めます。出場機会は現時点の見込みです。</p>
        </div>
        <div className="choice-grid">
          {career.choices.map(choice => <ChoiceCard key={choice.id} choice={choice} choose={play} academy={career.stage === 2} />)}
        </div>
      </section>
    )
  }
  const totals = careerStats(career)
  return (
    <section className="panel">
      <p className="eyebrow">{stage.ages}</p>
      <h1 tabIndex={-1}>{stage.title}</h1>
      <dl className="summary-stats">
        <div><dt>通算出場</dt><dd>{totals.appearances}</dd></div>
        <div><dt>通算得点</dt><dd>{totals.goals}</dd></div>
        <div><dt>通算アシスト</dt><dd>{totals.assists}</dd></div>
      </dl>
      <Skills career={career} />
      <button type="button" className="primary" onClick={() => play()}>シーズンを進める</button>
    </section>
  )
}

function SeasonLine({ season, goalkeeper }: { season: Season; goalkeeper: boolean }) {
  return (
    <li className="season-line">
      <strong>{season.age}歳</strong>
      <div><span>{season.clubId ? clubName(season.clubId) : '育成'} · OVR {season.ovrStart} → {season.ovr}</span>
        {season.clubId && <small>{season.appearances} 試合{goalkeeper
          ? `・${season.cleanSheets} 無失点・${season.saves} セーブ` : `・${season.goals} 得点・${season.assists} アシスト`}</small>}
        {(season.honors.length > 0 || season.international) && <small className="positive">
          {[...season.honors.map(honor => HONOR_NAMES[honor]), ...(season.international ? ['代表選出'] : [])].join(' ／ ')}
        </small>}
        {season.injury !== 'none' && <small className="negative">{season.injury === 'major' ? '長期離脱' : '負傷'}</small>}
      </div>
    </li>
  )
}

function News({ career, next }: { career: Career; next: () => void }) {
  const seasons = career.seasons.filter(season => season.stage === career.stage)
  const events = career.events.filter(event => event.stage === career.stage)
  return (
    <section className="flow">
      <div>
        <p className="eyebrow">{STAGES[career.stage].title}</p>
        <h1 tabIndex={-1}>キャリアニュース</h1>
      </div>
      {career.stage === 2 && <div className="panel contract-note">
        <h2>18歳の契約判定</h2>
        <p>{CONTRACT_NEWS[career.firstContract]} {career.clubId && clubName(career.clubId)}</p>
      </div>}
      {events.length > 0 && (
        <section className="events" aria-labelledby="special-events">
          <h2 id="special-events">特殊イベント</h2>
          {events.map(event => (
            <article key={`${event.age}-${event.id}`} className={`story ${event.format}`}>
              <p className="eyebrow">{event.format === 'flash' ? '速報' : '特集'} <span aria-hidden="true">·</span> {event.age}歳 {event.clubId && ` · ${clubName(event.clubId)}`}</p>
              <h3>{event.headline}</h3><p>{event.body}</p>
            </article>
          ))}
        </section>
      )}
      <section className="panel" aria-labelledby="season-review">
        <h2 id="season-review">シーズン成績</h2>
        <ul className="season-list">
          {seasons.map(season => <SeasonLine key={season.age} season={season} goalkeeper={career.player.position === 'GK'} />)}
        </ul>
      </section>
      {career.retirement && <p className="panel retirement-note">{career.retirement.reason}</p>}
      <button type="button" className="primary" onClick={next}>{career.retirement ? '引退結果を見る' : '次のステージへ'}</button>
    </section>
  )
}

export function CareerScreen({ career, next, play }: { career: Career; next: () => void; play: (choice?: string) => void }) {
  return (
    <div className="flow">
      <StageHeader career={career} />
      {career.phase === 'talent' && <Talent career={career} next={next} />}
      {career.phase === 'ready' && <Ready career={career} play={play} />}
      {career.phase === 'news' && <News career={career} next={next} />}
    </div>
  )
}
