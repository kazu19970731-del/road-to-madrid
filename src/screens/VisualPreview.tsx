import { useEffect, useState } from 'react'
import { SpinCard } from '../components/SpinCard.tsx'
import { SpinRatings } from '../components/SpinRatings.tsx'
import { Walkout } from '../components/Walkout.tsx'
import { MADRID_ID } from '../data/clubs.ts'
import { getOfficialEvent } from '../data/officialEvents.ts'
import { useReducedMotion } from '../presentation/motion.ts'
import { REVEAL_TIMINGS, WALKOUT_TIMINGS, type WalkoutCue } from '../presentation/spin.ts'
import type { RatingSnapshot, Season, SpinCard as Card } from '../types/game.ts'

const examples = [
  { label: 'N', id: 'A006', branch: 1 }, { label: 'R', id: 'A007', branch: 1 },
  { label: 'SR', id: 'A008', branch: 1 }, { label: 'SSR', id: 'C019', branch: 0 },
  { label: 'UR', id: 'C022', branch: 0 },
  { label: '怪我', id: 'A001', branch: 1 }, { label: '挫折', id: 'A016', branch: 2 },
  { label: 'マドリード加入', id: 'B005', branch: 0, walkout: 'madrid' },
  { label: '世界最優秀選手賞', id: 'B009', branch: 0, walkout: 'award' },
  { label: 'レモンターダ', id: 'C008', branch: 0 },
  { label: 'レジェンド引退', id: 'C025', branch: 0 },
] as const

type Example = typeof examples[number]
const player = '天野 レン'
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
  } : undefined
  return { season, card, cue, after, achievements }
}

export function VisualPreview() {
  const [example, setExample] = useState<Example>(examples[0])
  const [take, setTake] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [cue, setCue] = useState<WalkoutCue>()
  const reducedMotion = useReducedMotion()
  const { season, card, after, achievements, cue: nextCue } = sample(example)
  const duration = nextCue ? WALKOUT_TIMINGS[nextCue.kind] : REVEAL_TIMINGS[card.rarity]

  useEffect(() => {
    if (reducedMotion) {
      setPlaying(false)
      setCue(undefined)
    }
  }, [reducedMotion])

  function play(selected: Example) {
    setExample(selected)
    setTake(value => value + 1)
    setPlaying(true)
    setCue(reducedMotion ? undefined : sample(selected).cue)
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
    <div className="preview-options" role="group" aria-label="演出の種類">
      {examples.map(item => <button key={item.id} type="button" className="secondary"
        aria-pressed={item.id === example.id} onClick={() => play(item)}>{item.label}</button>)}
    </div>
    <section className="preview-result" aria-label="選択した演出">
      <div className="preview-controls">
        <span>{example.label} · {card.rarity} · {duration / 1000}秒</span>
        <button className="secondary" type="button" onClick={stop}>演出をスキップ</button>
      </div>
      <div className="preview-frame" key={take}>
        <SpinCard season={season} card={card} newUnlocks={achievements} animate={playing && !reducedMotion && !nextCue} />
        <SpinRatings now={after} spin={season.spin} animate={playing && !reducedMotion && !nextCue} />
      </div>
    </section>
    {!reducedMotion && cue && <Walkout cue={cue} onFinish={stop} />}
  </main>
}
