import { RATING_LABELS } from '../data/labels.ts'
import { useEffect, useRef, useState } from 'react'
import { BALANCE as B } from '../data/balance.ts'
import { choiceName, clubName, getClub, MADRID_ID } from '../data/clubs.ts'
import { TALENT_COPY } from '../data/editorial.ts'
import { EuroAmount, POSITIONS_LABEL } from '../components/Layout.tsx'
import { SpinCard } from '../components/SpinCard.tsx'
import { DECISION_AGES } from '../engine/career.ts'
import { growthOutlook } from '../engine/player.ts'
import { marketValue, ratingSnapshot, seasonCard } from '../engine/spinResult.ts'
import { RATING_KEYS, type Career, type Choice, type RatingSnapshot, type Season } from '../types/game.ts'

const MIN_SPIN_INTERVAL = 240

function Stats({ now, before }: { now: RatingSnapshot; before?: RatingSnapshot }) {
  return (
    <dl className="spin-stats" aria-label="選手能力">
      {RATING_KEYS.map((key, index) => {
        const previous = before?.[key]
        const delta = previous === undefined ? 0 : now[key] - previous
        return (
          <div key={key} className={index < 4 ? 'spin-stat feature-stat' : 'spin-stat'}>
            <dt>{RATING_LABELS[key]}</dt>
            <dd>
              {delta !== 0 && <span className="stat-from">{previous}→</span>}
              <strong>{now[key]}</strong>
              {before && <span className={delta > 0 ? 'stat-delta positive' : delta < 0 ? 'stat-delta negative' : 'stat-delta muted'}>
                {delta > 0 ? '+' : delta < 0 ? '−' : '±'}{Math.abs(delta)}
              </span>}
            </dd>
          </div>
        )
      })}
    </dl>
  )
}

function Talent({ career, onStart }: { career: Career; onStart: () => void }) {
  const [skipMotion, setSkipMotion] = useState(false)
  const { player } = career
  const ratings = ratingSnapshot(player)
  return (
    <section className="panel">
      <h1 tabIndex={-1}>才能抽選</h1>
      <div className={skipMotion ? 'talent-card' : 'talent-card card-opening'} data-rarity={player.rarity}>
        <div className="talent-portrait" aria-hidden="true"><span className="jersey">{player.position}</span></div>
        <div className="talent-details">
          <strong className="talent-rarity">{player.rarity}</strong>
          <h2>{player.name}</h2>
          <p className="muted">{player.nationality} · {POSITIONS_LABEL[player.position]}</p>
          <p>{RATING_LABELS.OVR} {ratings.OVR} · {RATING_LABELS.POT} {ratings.POT}</p>
          <p>{TALENT_COPY[player.rarity]}</p>
        </div>
      </div>
      <div className="actions">
        <button className="primary" type="button" onClick={onStart}>進路を選ぶ</button>
        {!skipMotion && <button className="secondary motion-skip" type="button" onClick={() => setSkipMotion(true)}>演出をスキップ</button>}
      </div>
    </section>
  )
}

function Forecast({ career, choice, choose }: { career: Career; choice: Choice; choose: (id: string) => void }) {
  const club = getClub(choice.clubId)
  const gain = Math.round(growthOutlook(career.player, {
    age: career.age, development: choice.development, opportunity: choice.opportunity,
  }) * 10) / 10
  const name = choiceName(choice, career.clubId)
  return (
    <button className="season-offer" data-madrid={choice.clubId === MADRID_ID || undefined}
      type="button" onClick={() => choose(choice.id)} aria-label={`${name}を選ぶ`}>
      <span className="offer-heading"><strong>{name}</strong> {club && <small>クラブ格 {club.tier}</small>}</span>
      <span className="offer-numbers">
        <span>出場 <strong>{choice.opportunity}</strong>/100</span>
        <span>成長期待 <strong>{gain > 0 ? '+' : ''}{gain}</strong></span>
        {club && <span>年俸 <strong><EuroAmount millions={choice.salary} /></strong></span>}
      </span>
    </button>
  )
}

function KeyNumbers({ season, career }: { season: Season; career: Career }) {
  const goalkeeper = career.player.position === 'GK'
  return (
    <section className="season-numbers" aria-label="今季の主要成績">
      <p className="muted">{season.age}歳シーズン</p>
      {season.clubId ? <dl>
        <div><dt>出場</dt><dd>{season.appearances}<small> 試合</small></dd></div>
        <div><dt>{goalkeeper ? 'セーブ' : '得点'}</dt><dd>{goalkeeper ? season.saves : season.goals}</dd></div>
        <div><dt>{goalkeeper ? '無失点' : 'アシスト'}</dt><dd>{goalkeeper ? season.cleanSheets : season.assists}</dd></div>
      </dl> : <p>アカデミー育成</p>}
    </section>
  )
}

function SeasonLoop({ career, onSpin, onChoose, onHistory, newUnlocks }: {
  career: Career; onSpin: (age: number) => void; onChoose: (id: string) => void
  onHistory: () => void; newUnlocks: readonly string[]
}) {
  const [locked, setLocked] = useState(false)
  const [skipMotion, setSkipMotion] = useState(false)
  const [freshSeason, setFreshSeason] = useState<number>()
  const [freshSigning, setFreshSigning] = useState<number>()
  const lockUntil = useRef(0)
  const unlock = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (unlock.current) clearTimeout(unlock.current) }, [])

  const { player, age } = career
  const pending = career.phase === 'decision'
  const last = career.seasons.at(-1)
  const card = last ? seasonCard(career, last) : undefined
  const home = career.clubId ? clubName(career.clubId) : career.academyId
    ? career.decisions[0]?.choice.name ?? '育成選手' : '育成選手'
  const joining = career.clubId === MADRID_ID && last?.clubId !== MADRID_ID &&
    career.decisions.some(row => row.age === age && row.choice.clubId === MADRID_ID)
  const nextMarket = DECISION_AGES.find(threshold => threshold > age)
  const nextStep = pending ? '選択を確定すると再開' : age < 18 ? `プロ契約判定まで ${18 - age}年` : nextMarket
    ? `次の移籍市場まで ${nextMarket - age}年`
    : age < B.retirement.normalAge ? `引退判定まで ${B.retirement.normalAge - age}年` : '引退判定期間'

  function spin() {
    if (pending || performance.now() < lockUntil.current) return
    lockUntil.current = performance.now() + MIN_SPIN_INTERVAL
    setLocked(true)
    setFreshSeason(age)
    onSpin(age)
    if (unlock.current) clearTimeout(unlock.current)
    unlock.current = setTimeout(() => setLocked(false), MIN_SPIN_INTERVAL)
  }

  const eventResult = last && card && <div aria-live="polite" aria-atomic="true">
    <SpinCard key={last.age} season={last} card={card} newUnlocks={newUnlocks} animate={!skipMotion && freshSeason === last.age} />
  </div>

  return (
    <section className="season-loop">
      <header className="player-docket">
        <div>
          <p className="player-meta">{player.nationality} · {player.position} <span className="talent-label" data-rarity={player.rarity}>{player.rarity}</span></p>
          <h1 tabIndex={-1}>{player.name}</h1>
          <p className="player-club">現在の所属 · {home}</p>
        </div>
        <p className="player-age"><strong>{age}</strong><small> 歳</small></p>
      </header>
      <div className="season-utilities">
        <button type="button" className="secondary" onClick={onHistory}>履歴を見る</button>
        <button type="button" className="secondary motion-skip" aria-pressed={skipMotion} onClick={() => setSkipMotion(!skipMotion)}>
          {skipMotion ? '演出をオン' : '演出をオフ'}
        </button>
      </div>
      {joining && <div className={`madrid-signing${!skipMotion && freshSigning === age ? ' spin-reveal' : ''}`} data-kind="madrid" data-rarity="UR">
        <strong>♛ {clubName(MADRID_ID)}加入</strong>
      </div>}
      {pending && eventResult}
      {pending && (
        <section className="market-panel" aria-labelledby="market-title">
          <h2 id="market-title">{age === 15 ? '育成の進路' : age === 22 ? '移籍か残留か' : 'キャリア最大の決断'}</h2>
          <div className="season-offers">
            {career.choices.map(choice => <Forecast key={choice.id} career={career} choice={choice} choose={id => {
              setFreshSeason(undefined)
              if (choice.clubId === MADRID_ID && career.clubId !== MADRID_ID) setFreshSigning(age)
              onChoose(id)
            }} />)}
          </div>
        </section>
      )}
      <Stats now={ratingSnapshot(player)} before={last?.spin?.before} />
      {!pending && eventResult}
      <div className="season-totals">
        {last ? <KeyNumbers season={last} career={career} /> : <p className="muted">15歳シーズンから開始</p>}
        <div className="market-value"><small>推定市場価値</small><strong><EuroAmount millions={marketValue(career)} /></strong></div>
      </div>
      <div className="spin-dock">
        <p className="spin-countdown">{nextStep}</p>
        <button type="button" className="spin-button" onClick={spin}
          aria-disabled={pending || locked} data-pending={pending ? 'true' : undefined}
          onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault() }}>
          <strong>SPIN！</strong><span>{age}歳のシーズン</span>
        </button>
      </div>
    </section>
  )
}

export function CareerScreen({ career, onStart, ...props }: {
  career: Career; onStart: () => void; onSpin: (age: number) => void; onChoose: (id: string) => void
  onHistory: () => void; newUnlocks: readonly string[]
}) {
  return career.phase === 'talent' ? <Talent career={career} onStart={onStart} /> : <SeasonLoop career={career} {...props} />
}
