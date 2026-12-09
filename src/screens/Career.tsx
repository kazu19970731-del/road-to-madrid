import { useGrowthProgress } from '../presentation/growthMotion.ts'
import { RevealDialog } from '../components/RevealDialog.tsx'
import { seasonHonors } from '../engine/competitions.ts'
import { honorName } from '../data/competitions.ts'
import { StageArt } from '../components/EventVisual.tsx'
import { STAGE_BACKGROUNDS } from '../presentation/art.ts'
import { RATING_LABELS } from '../data/labels.ts'
import { signed, SpinRatings } from '../components/SpinRatings.tsx'
import { MOTION_LABELS, motionTime, type MotionMode } from '../presentation/motion.ts'
import { GROWTH_REVEAL_TIME, REVEAL_TIMINGS, revealedRating, SPIN_INTERVAL } from '../presentation/spin.ts'
import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { BALANCE as B } from '../data/balance.ts'
import { choiceName, clubName, getClub, MADRID_ID } from '../data/clubs.ts'
import { TALENT_COPY } from '../data/editorial.ts'
import { EuroAmount, POSITIONS_LABEL } from '../components/Layout.tsx'
import { SpinCard } from '../components/SpinCard.tsx'
import { DECISION_AGES } from '../engine/career.ts'
import { growthOutlook } from '../engine/player.ts'
import { marketValue, ratingSnapshot, seasonCard } from '../engine/spinResult.ts'
import { SKILLS, type Career, type Choice, type Season } from '../types/game.ts'

export function Talent({ player, onStart, animate, mode = animate ? 'standard' : 'off' }: {
  player: Career['player']; onStart: () => void; animate: boolean; mode?: MotionMode
}) {
  const [revealed, setRevealed] = useState(false)
  const ratings = ratingSnapshot(player)
  const special = player.rarity === 'SSR' || player.rarity === 'UR'
  const duration = special ? motionTime(REVEAL_TIMINGS[player.rarity], mode) : 0
  const playing = !revealed && duration > 0
  useEffect(() => {
    if (!playing) return
    const timer = setTimeout(() => setRevealed(true), duration)
    return () => clearTimeout(timer)
  }, [duration, playing])
  return (
    <section className="panel talent-panel" style={{ '--talent-time': `${duration}ms` } as CSSProperties}
      data-playing={playing} onClick={() => { if (playing) setRevealed(true) }}>
      <h1 tabIndex={-1}>才能抽選</h1>
      {special && mode !== 'off' && <StageArt path={STAGE_BACKGROUNDS.tunnel} className="art-image talent-backdrop" />}
      <div className={playing ? 'talent-card card-opening' : 'talent-card'} data-rarity={player.rarity}>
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
        {playing ? <button key="skip" className="secondary motion-skip" type="button" onClick={event => {
          event.stopPropagation(); setRevealed(true)
        }}>演出をスキップ</button> :
          <button key="start" className="primary" type="button" onClick={onStart}>進路を選ぶ</button>}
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

const featuredSkills = [...SKILLS, 'REP'] as const

function SeasonLoop({ career, onSpin, onChoose, onHistory, newUnlocks, freshAge, mode, motionMode, changeMotion, skip }: {
  career: Career; onSpin: (age: number) => void; onChoose: (id: string) => void
  onHistory: () => void; newUnlocks: readonly string[]
  freshAge?: number; mode: MotionMode; motionMode: MotionMode; changeMotion: (mode: MotionMode) => void; skip: () => void
}) {
  const [detailAge, setDetailAge] = useState<number>()
  const [locked, setLocked] = useState(false)
  const lockUntil = useRef(0)
  const unlock = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (unlock.current) clearTimeout(unlock.current) }, [])

  const { player, age } = career
  const pending = career.phase === 'decision'
  const last = career.seasons.at(-1)
  const card = last ? last.spin?.card ?? seasonCard(career, last) : undefined
  const ratings = ratingSnapshot(player)
  const ovrDelta = last?.spin ? last.spin.after.OVR - last.spin.before.OVR : 0
  const home = career.clubId ? clubName(career.clubId) : career.academyId
    ? career.decisions[0]?.choice.name ?? '育成選手' : '育成選手'
  const joining = career.clubId === MADRID_ID && last?.clubId !== MADRID_ID &&
    career.decisions.some(row => row.age === age && row.choice.clubId === MADRID_ID)
  const nextMarket = DECISION_AGES.find(threshold => threshold > age)
  const nextStep = pending ? '選択を確定すると再開' : age < 18 ? `プロ契約判定まで ${18 - age}年` : nextMarket
    ? `次の移籍市場まで ${nextMarket - age}年`
    : age < B.retirement.normalAge ? `引退判定まで ${B.retirement.normalAge - age}年` : '引退判定期間'

  function spin() {
    if (pending || fresh || performance.now() < lockUntil.current) return
    lockUntil.current = performance.now() + SPIN_INTERVAL
    setLocked(true)
    onSpin(age)
    if (unlock.current) clearTimeout(unlock.current)
    unlock.current = setTimeout(() => setLocked(false), SPIN_INTERVAL)
  }

  const fresh = mode !== 'off' && freshAge !== undefined && freshAge === last?.age
  const duration = motionTime(GROWTH_REVEAL_TIME, mode)
  const progress = useGrowthProgress(fresh ? freshAge : undefined, duration)
  const ovr = last?.spin ? revealedRating(last.spin.before.OVR, ratings.OVR, progress, true) : ratings.OVR
  const eventResult = last && card && <div className="season-event" aria-live="polite" aria-atomic="true" onClick={() => { if (fresh) skip() }}>
    <SpinCard key={last.age} season={last} card={card} newUnlocks={newUnlocks} animate={fresh}
      duration={duration} openArt={() => { if (fresh) skip(); else setDetailAge(last.age) }} />
  </div>

  return (
    <section className="season-loop">
      <header className="player-docket">
        <div className="roster-kit" aria-hidden="true"><span className="jersey">{player.position}</span></div>
        <div className="roster-profile">
          <p className="player-meta">{player.nationality} · {POSITIONS_LABEL[player.position]} <span className="talent-label" data-rarity={player.rarity}>{player.rarity}</span></p>
          <h1 tabIndex={-1}>{player.name}</h1>
          <p className="player-club">{home}</p>
        </div>
        <div className="roster-age"><strong>{age}歳</strong><span>ポテンシャル {ratings.POT}</span></div>
      </header>
      <div className="ovr-panel" data-growth={fresh && ovrDelta >= 4 ? 'surge' : undefined} onClick={() => { if (fresh) skip() }}>
        <div><span>総合能力</span><small>{career.seasons.length}シーズン完了</small></div>
        <div className="ovr-value">
          {last?.spin && ovrDelta !== 0 && <span className="ovr-before">{last.spin.before.OVR} →</span>}
          <strong>{ovr}</strong>
          {last?.spin && <span className={ovrDelta > 0 ? 'positive' : ovrDelta < 0 ? 'negative' : 'muted'}
            data-visible={progress >= .73}>{signed(ovrDelta)}</span>}
        </div>
      </div>
      <div className="growth-panel" onClick={() => { if (fresh) skip() }}>
        <SpinRatings now={ratings} spin={last?.spin} animate={fresh} keys={featuredSkills} progress={progress} gauges />
      </div>
      {joining && <div className="madrid-signing" data-kind="madrid" data-rarity="UR">
        <strong>♛ {clubName(MADRID_ID)}加入</strong>
      </div>}
      {pending && eventResult}
      {pending && (
        <section className="market-panel" aria-labelledby="market-title">
          <h2 id="market-title">{age === 15 ? '育成の進路' : age === 22 ? '移籍か残留か' : 'キャリア最大の決断'}</h2>
          <div className="season-offers">
            {career.choices.map(choice => <Forecast key={choice.id} career={career} choice={choice} choose={onChoose} />)}
          </div>
        </section>
      )}
      {!pending && eventResult}
      <div className="season-totals">
        {last ? <KeyNumbers season={last} career={career} /> : <p className="muted">15歳シーズンから開始</p>}
      </div>
      <details className="record season-detail">
        <summary>シーズン詳細・設定</summary>
        <dl className="season-secondary">
          <div><dt>知名度</dt><dd>{ratings.REP}</dd></div>
          <div><dt>コンディション</dt><dd>{ratings.CON}</dd></div>
          <div><dt>市場価値</dt><dd><EuroAmount millions={marketValue(career)} /></dd></div>
          {last?.clubId && <>
            <div><dt>年俸</dt><dd><EuroAmount millions={last.salary} /></dd></div>
            <div><dt>クラブ評価</dt><dd>{last.clubRating}</dd></div>
            <div><dt>代表</dt><dd>{last.international ? '選出' : '選出なし'}</dd></div>
            <div><dt>タイトル</dt><dd>{seasonHonors(last).map(honor => honorName(honor, last.clubId)).join('・') || 'なし'}</dd></div>
          </>}
        </dl>
        <div className="season-utilities">
          <button type="button" className="secondary" onClick={onHistory}>履歴を見る</button>
          <label>演出モード <select value={motionMode} onChange={event => changeMotion(event.target.value as MotionMode)}>
            {Object.entries(MOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></label>
        </div>
      </details>
      <div className="spin-dock">
        <div className="spin-dock-status"><p className="spin-countdown">{nextStep}</p>
          {fresh && <button type="button" className="secondary spin-skip" onClick={skip}>演出をスキップ</button>}
        </div>
        <button type="button" className="spin-button" onClick={spin}
          aria-disabled={pending || locked || fresh} data-pending={pending ? 'true' : undefined} data-pressed={mode !== 'off' && locked || undefined}
          onKeyDown={event => { if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault() }}>
          <strong>{pending ? '進路・移籍を選択' : 'SPIN'}</strong><span>{pending ? '' : '次のシーズンへ'}</span>
        </button>
      </div>
      {last && card && detailAge === last.age && <RevealDialog duration={0} label="イベント詳細" kind="detail"
        continueLabel="閉じる" onFinish={() => setDetailAge(undefined)}>
        <SpinCard season={last} card={card} newUnlocks={newUnlocks} cinematic />
      </RevealDialog>}
    </section>
  )
}

export function CareerScreen({ career, onStart, ...props }: {
  career: Career; onStart: () => void; onSpin: (age: number) => void; onChoose: (id: string) => void
  onHistory: () => void; newUnlocks: readonly string[]
  freshAge?: number; mode: MotionMode; motionMode: MotionMode; changeMotion: (mode: MotionMode) => void; skip: () => void
}) {
  return career.phase === 'talent' ? <Talent player={career.player} onStart={onStart} animate={props.mode !== 'off'} mode={props.mode} /> : <SeasonLoop career={career} {...props} />
}
