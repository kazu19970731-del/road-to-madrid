import { useEffect, useState } from 'react'
import { SeasonReveal } from '../components/SeasonReveal.tsx'
import { Talent } from './Career.tsx'
import { SpinCard } from '../components/SpinCard.tsx'
import { SpinRatings } from '../components/SpinRatings.tsx'
import { Walkout } from '../components/Walkout.tsx'
import { MADRID_ID } from '../data/clubs.ts'
import { getOfficialEvent } from '../data/officialEvents.ts'
import { MOTION_LABELS, motionTime, useReducedMotion, type MotionMode } from '../presentation/motion.ts'
import { REVEAL_TIMINGS, WALKOUT_TIMINGS, type WalkoutCue } from '../presentation/spin.ts'
import type { Player, Rarity, RatingSnapshot, Season, SpinCard as Card } from '../types/game.ts'

const examples = [
  { label: 'N', id: 'A006', branch: 1 }, { label: 'R', id: 'A007', branch: 1 },
  { label: 'SR', id: 'A008', branch: 1 }, { label: 'SSR', id: 'C019', branch: 0 },
  { label: 'UR', id: 'C022', branch: 0 },
  { label: '怪我', id: 'A001', branch: 1 }, { label: '希少な挫折', id: 'A016', branch: 2 },
  { label: 'マドリード加入', id: 'B005', branch: 0, walkout: 'madrid' },
  { label: '世界最優秀選手賞', id: 'B009', branch: 0, walkout: 'award' },
  { label: '歴史的な大逆転', id: 'C008', branch: 0, walkout: 'remontada' },
  { label: '初出場', id: 'B005', branch: 0, walkout: 'debut' },
  { label: '欧州制覇', id: 'C022', branch: 0, walkout: 'europe' },
  { label: 'レジェンド認定', id: 'C025', branch: 0, walkout: 'legend' },
  { label: 'レジェンド引退', id: 'C025', branch: 0, walkout: 'farewell' },
] as const

type Example = typeof examples[number]
const player = '天野 レン'
const talents: Rarity[] = ['N', 'R', 'SR', 'SSR', 'UR']
const talentSample: Player = {
  name: player, nationality: '日本', position: 'CF', rarity: 'N',
  skills: { TEC: 61, SPD: 62, PHY: 58, IQ: 60, MEN: 59 }, pot: 88, rep: 1, con: 99,
  traits: { growth: 'standard', injuryResistance: 50, adaptation: 50, starPower: 50, professionalism: 50, clutch: 50 },
}
const before: RatingSnapshot = { OVR: 84, POT: 91, REP: 72, CON: 74, TEC: 88, SPD: 90, PHY: 79, IQ: 79, MEN: 80 }

function sample(example: Example) {
  const event = getOfficialEvent(example.id)!
  const outcome = event.outcomes[example.branch]
  const { ovr = 0, pot = 0, rep = 0, achievements = [] } = outcome.effects
  const after = { ...before, OVR: before.OVR + 1 + ovr, POT: before.POT + pot,
    REP: before.REP + 2 + rep, CON: before.CON + 2, TEC: before.TEC + 1 + ovr }
  const walkout = 'walkout' in example ? example.walkout : undefined
  const card: Card = {
    kind: walkout === 'madrid' ? 'madrid' : walkout === 'award' ? 'worldPlayer' : 'event',
    headline: event.headline, body: outcome.text, rarity: event.rarity, eventId: event.id,
    visualId: event.visualId, animationId: event.animationId,
  }
  const madrid = event.category === 'madrid' || walkout === 'madrid'
  const season: Season = {
    age: example.id === 'C025' ? 35 : 28, stage: example.id === 'C025' ? 7 : 6,
    clubId: madrid ? MADRID_ID : 'london-regent', ovrStart: before.OVR, ovr: after.OVR,
    pot: after.POT, appearances: 40, goals: 8, assists: 5, cleanSheets: 0, saves: 0, rating: 86, clubRating: 80,
    injury: example.id === 'A001' ? 'major' : 'none', condition: after.CON, international: false,
    eligible: ['league', 'cup', 'europe'], salary: 6,
    honors: walkout === 'award' ? ['worldPlayer'] : example.id === 'C008' || example.id === 'C025' ? ['europe'] : [],
    spin: { card, before, after, milestones: [...achievements], eventChanges: { OVR: ovr, POT: pot, REP: rep, TEC: ovr } },
  }
  const cue: WalkoutCue | undefined = walkout ? {
    kind: walkout, player, club: madrid ? 'マドリード・コロナ' : 'ロンドン・リージェント', age: season.age,
    detail: walkout === 'madrid' ? '日本 · CF · 総合能力 84' : walkout === 'award' ? '40試合 · 8得点・5アシスト'
      : walkout === 'debut' ? '初出場シーズン' : walkout === 'europe' ? '欧州チャンピオン杯優勝'
      : walkout === 'remontada' ? outcome.text : 'コロナの伝説 · 514試合',
    achievement: walkout === 'legend' ? '新規実績「コロナの伝説」' : undefined,
  } : undefined
  return { season, card, cue, after, achievements }
}

export function VisualPreview() {
  const [example, setExample] = useState<Example>(examples[0])
  const [talent, setTalent] = useState<Rarity>()
  const [take, setTake] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [cue, setCue] = useState<WalkoutCue>()
  const [selectedMode, setMode] = useState<MotionMode>('standard')
  const reducedMotion = useReducedMotion()
  const { season, card, after, achievements, cue: nextCue } = sample(example)
  const walkoutKind = nextCue?.kind
  const mode = reducedMotion ? 'off' : selectedMode
  const duration = motionTime(nextCue ? WALKOUT_TIMINGS[nextCue.kind] : REVEAL_TIMINGS[card.rarity], mode)
  const rare = card.rarity === 'SSR' || card.rarity === 'UR'

  useEffect(() => {
    if (!playing || walkoutKind || rare) return
    const timer = setTimeout(() => setPlaying(false), duration)
    return () => clearTimeout(timer)
  }, [playing, duration, rare, walkoutKind])

  function play(selected: Example) {
    setTalent(undefined)
    setExample(selected)
    setTake(value => value + 1)
    setPlaying(true)
    setCue(sample(selected).cue)
  }

  function stop() {
    setPlaying(false)
    setCue(undefined)
  }

  return <main className="visual-preview">
    <header>
      <p className="eyebrow">ROAD TO MADRID</p>
      <h1>演出プレビュー</h1>
      <p className="muted">演出を選ぶと、その場で再生します。</p>
    </header>
    <label>演出モード <select value={selectedMode} onChange={event => { stop(); setMode(event.target.value as MotionMode) }}>
      {Object.entries(MOTION_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></label>
    <div className="preview-options" role="group" aria-label="初期才能">
      {talents.map(rarity => <button key={rarity} type="button" className="secondary"
        aria-pressed={talent === rarity} onClick={() => { stop(); setTalent(rarity); setTake(value => value + 1) }}>
        初期才能 {rarity}
      </button>)}
    </div>
    <div className="preview-options" role="group" aria-label="演出の種類">
      {examples.map(item => <button key={item.label} type="button" className="secondary"
        aria-pressed={!talent && item.label === example.label} onClick={() => play(item)}>{item.label}</button>)}
    </div>
    {talent ? <Talent key={take} player={{ ...talentSample, rarity: talent }}
      animate={mode !== 'off'} mode={mode} onStart={() => setTalent(undefined)} /> : <section className="preview-result" aria-label="選択した演出">
      <div className="preview-controls">
        <span>{example.label} · {card.rarity} · {duration / 1000}秒</span>
        <button className="secondary" type="button" onClick={stop}>演出をスキップ</button>
      </div>
      <div className="preview-frame" key={take}>
        <SpinCard season={season} card={card} newUnlocks={achievements} duration={duration} animate={playing && mode !== 'off' && !nextCue && !rare} />
        <SpinRatings now={after} spin={season.spin} animate={playing && mode !== 'off' && !nextCue && !rare} />
      </div>
    </section>}
    {cue && <Walkout cue={cue} mode={mode} onFinish={stop} />}
    {playing && !cue && rare && <SeasonReveal season={season} card={card} mode={mode} newUnlocks={achievements} onFinish={stop} />}
  </main>
}
