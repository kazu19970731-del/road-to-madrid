import { useState, type FormEvent } from 'react'
import { NATIONALITIES } from '../data/clubs.ts'
import { POSITIONS, type Career, type Position, type Profile } from '../types/game.ts'
import { POSITIONS_LABEL } from '../components/Layout.tsx'

export function Home({ active, start, resume }: { active: Career | null; start: () => void; resume: () => void }) {
  return (
    <section className="hero" aria-labelledby="home-title">
      <div aria-hidden="true" className="hero-art"><div className="hero-floodlights" /><div className="hero-pitch" /></div>
      <div className="hero-content">
        <h1 id="home-title" lang="en" tabIndex={-1}>ROAD TO<br /><span>MADRID</span></h1>
        <p className="hero-tagline">15歳から、ピッチを去る日まで。</p>
        <p>進路を選び、結果を残し、マドリードへの道を切り開く。<br className="wide-break" /> サッカー選手人生シミュレーション。</p>
        {active ? (
          <>
            <button type="button" className="primary" onClick={resume}>{active.phase === 'finished' ? '前回の結果を見る' : 'キャリアの続きから'}</button>
            {active.phase === 'finished' && <button type="button" className="secondary" onClick={start}>新しいキャリア</button>}
          </>
        ) : <button type="button" className="primary" onClick={start}>キャリアを始める</button>}
      </div>
    </section>
  )
}

export function CreatePlayer({ onCreate }: { onCreate: (profile: Profile) => void }) {
  const [name, setName] = useState('')
  const [nationality, setNationality] = useState<string>(NATIONALITIES[0])
  const [position, setPosition] = useState<Position>('CF')
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim()) onCreate({ name: name.trim(), nationality, position })
  }
  return (
    <section className="panel create-panel">
      <p className="eyebrow">ステージ 1 / 7 <span aria-hidden="true">·</span> 15歳</p>
      <h1 tabIndex={-1}>選手を作成</h1>
      <form onSubmit={submit}>
        <label htmlFor="player-name">選手名</label>
        <input id="player-name" name="player-name" autoComplete="off" required maxLength={24} value={name}
          onChange={event => setName(event.target.value)} placeholder="例：山田 翼" />
        <label htmlFor="nationality">国籍</label>
        <select id="nationality" value={nationality} onChange={event => setNationality(event.target.value)}>
          {NATIONALITIES.map(country => <option key={country}>{country}</option>)}
        </select>
        <label htmlFor="position">ポジション</label>
        <select id="position" value={position} onChange={event => setPosition(event.target.value as Position)}>
          {POSITIONS.map(id => <option key={id} value={id}>{id} · {POSITIONS_LABEL[id]}</option>)}
        </select>
        <button className="primary" type="submit" disabled={!name.trim()}>才能を抽選する</button>
      </form>
    </section>
  )
}
