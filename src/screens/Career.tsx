import { useState } from 'react'
import { STAGES } from '../data/balance.ts'
import { clubName, getClub, HONOR_NAMES, MADRID_ID } from '../data/clubs.ts'
import { EDITORIAL_LABELS, TALENT_COPY } from '../data/editorial.ts'
import { EuroAmount, POSITIONS_LABEL, StageHeader } from '../components/Layout.tsx'
import { SKILLS, type Career, type Choice, type Season } from '../types/game.ts'
import { isDecisionStage } from '../engine/career.ts'
import { careerStats } from '../engine/result.ts'
import { careerNews, choiceBrief, decisionBrief } from '../engine/editorial.ts'
import { overall } from '../engine/player.ts'

const SKILL_NAMES = { TEC: 'テクニック', SPD: 'スピード', PHY: 'フィジカル', IQ: 'サッカーIQ', MEN: 'メンタリティ' }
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
      <div className={skipMotion ? 'talent-card' : 'talent-card card-opening'} data-rarity={career.player.rarity}>
        <div className="talent-portrait" aria-hidden="true"><span className="jersey">{career.player.position}</span></div>
        <div className="talent-details">
          <strong className="talent-rarity">{career.player.rarity}</strong>
          <h2>{career.player.name}</h2>
          <p className="muted">{career.player.nationality} · {POSITIONS_LABEL[career.player.position]}</p>
          <dl className="small-stats talent-stats">
            <div><dt>OVR</dt><dd>{overall(career.player.skills, career.player.position)}</dd></div>
            <div><dt>POT</dt><dd>{career.player.pot}</dd></div>
          </dl>
          <p>{TALENT_COPY[career.player.rarity]}</p>
        </div>
      </div>
      <Skills career={career} />
      <div className="actions">
        <button className="primary" type="button" onClick={next}>育成の進路へ</button>
        {!skipMotion && <button className="secondary motion-skip" type="button" onClick={() => setSkipMotion(true)}>演出をスキップ</button>}
      </div>
    </section>
  )
}

function ChoiceCard({ choice, career, choose }: { choice: Choice; career: Career; choose: (id: string) => void }) {
  const outlook = choiceBrief(career, choice)
  const club = getClub(choice.clubId)
  const gain = Math.round(outlook.growth * 10) / 10
  return (
    <article className={choice.clubId === MADRID_ID ? 'choice-card madrid-choice' : 'choice-card'}>
      <h2>{choice.name}</h2>
      {club && <p>{club.region} · Tier {club.tier}{outlook.starter && ' · 主力候補'}</p>}
      <div className="decision-tradeoff">
        <p><strong className="positive">期待</strong> {outlook.promise}</p>
        <p><strong className="negative">リスク</strong> {outlook.risk}</p>
      </div>
      <dl className="choice-stats">
        <div><dt>出場機会</dt><dd>{choice.opportunity}<small>/100</small></dd></div>
        <div><dt>成長見込み</dt><dd>{gain > 0 ? '+' : ''}{gain}<small>OVR/年</small></dd></div>
        <div><dt>名声</dt><dd>{choice.prestige}<small>/100</small></dd></div>
        {career.stage !== 2 && <div><dt>年俸</dt><dd><EuroAmount millions={choice.salary} /></dd></div>}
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
        <div className="panel decision-lead">
          <p className="eyebrow">意思決定 {career.decisions.length + 1} / 3 · {stage.ages}</p>
          <h1 tabIndex={-1}>{question}</h1>
          <p>{decisionBrief(career)}</p>
        </div>
        <p className="muted decision-hint">出場機会は現時点の見込み。成長見込みは負傷がない場合の今季の目安です。</p>
        <div className="choice-grid">
          {career.choices.map(choice => <ChoiceCard key={choice.id} choice={choice} career={career} choose={play} />)}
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
  const articles = careerNews(career)
  const first = seasons[0]
  const last = seasons.at(-1)
  const matches = seasons.reduce((total, row) => total + row.appearances, 0)
  return (
    <section className="flow">
      <div>
        <p className="eyebrow">{STAGES[career.stage].title}</p>
        <h1 tabIndex={-1}>キャリアニュース</h1>
      </div>
      {articles.map((article, index) => (
        <article key={article.id} className={`story ${article.format}${index === 0 ? ' top-story' : ''}`} data-rarity={article.rarity}>
          <p className="eyebrow">{EDITORIAL_LABELS[article.format]} <span aria-hidden="true">·</span> {article.age}歳</p>
          <h2>{article.headline}</h2><p>{article.body}</p>
        </article>
      ))}
      {first && last && <details className="panel season-details">
        <summary>
          <strong>シーズン成績</strong>
          <span className="muted">OVR {first.ovrStart} → {last.ovr}{career.stage > 2 && ` · ${matches}試合`}</span>
        </summary>
        <ul className="season-list">
          {seasons.map(season => <SeasonLine key={season.age} season={season} goalkeeper={career.player.position === 'GK'} />)}
        </ul>
      </details>}
      {career.retirement && career.firstContract !== 'none' && <p className="panel retirement-note">{career.retirement.reason}</p>}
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
