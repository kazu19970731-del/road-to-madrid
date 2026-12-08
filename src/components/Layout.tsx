import type { ReactNode } from 'react'
import type { Career, Position } from '../types/game.ts'
import { STAGES } from '../data/balance.ts'
import { clubName } from '../data/clubs.ts'
import { overall } from '../engine/player.ts'

export const POSITIONS_LABEL: Record<Position, string> = {
  GK: 'ゴールキーパー', CB: 'センターバック', SB: 'サイドバック',
  DM: '守備的ミッドフィルダー', CM: 'セントラルミッドフィルダー',
  WG: 'ウイング', CF: 'センターフォワード',
}

export type Screen = 'home' | 'create' | 'career' | 'collection' | 'records'

export function Layout({ screen, navigate, children }: {
  screen: Screen; navigate: (screen: Screen) => void; children: ReactNode
}) {
  const tabs = [['home', 'ホーム'], ['collection', 'コレクション'], ['records', 'キャリア記録']] as const
  return (
    <div className="app">
      <header className="header">
        <button className="brand" type="button" onClick={() => navigate('home')} aria-label="ROAD TO MADRID ホーム">
          ROAD TO <span>MADRID</span>
        </button>
        <nav aria-label="メインメニュー">
          {tabs.map(([id, label]) =>
            <button type="button" key={id} aria-current={screen === id ? 'page' : undefined} onClick={() => navigate(id)}>{label}</button>)}
        </nav>
      </header>
      {children}
      <footer className="footer">まいにちマドリディスタ</footer>
    </div>
  )
}

export function StageHeader({ career }: { career: Career }) {
  const { player, stage, age } = career
  const team = career.clubId ? clubName(career.clubId) : stage <= 2 ? '育成選手' : '無所属'
  return (
    <div className="stage-header">
      <div className="stage-top">
        <span className="stage-index">ステージ {stage} / 7</span>
        <span>{age}歳 <span aria-hidden="true">·</span> {team}</span>
      </div>
      <progress value={stage} max={7} aria-label="キャリアのステージ進捗" />
      <div className="stage-player">
        <strong>{player.name} <small>{player.position}</small></strong>
        <dl className="small-stats">
          <div><dt>OVR</dt><dd>{overall(player.skills, player.position)}</dd></div>
          <div><dt>POT</dt><dd>{player.pot}</dd></div>
        </dl>
      </div>
      <span className="screen-reader">{STAGES[stage].title}</span>
    </div>
  )
}

export function EuroAmount({ millions }: { millions: number }) {
  if (millions === 0) return <>—</>
  return <>{Math.round(millions * 100).toLocaleString('ja-JP')} <small className="currency-unit">万ユーロ</small></>
}
