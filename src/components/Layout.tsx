import type { ReactNode } from 'react'
import type { Position } from '../types/game.ts'

export const POSITIONS_LABEL: Record<Position, string> = {
  GK: 'ゴールキーパー', CB: 'センターバック', SB: 'サイドバック',
  DM: '守備的ミッドフィルダー', CM: 'セントラルミッドフィルダー',
  WG: 'ウイング', CF: 'センターフォワード',
}

export type Screen = 'home' | 'create' | 'career' | 'collection' | 'records' | 'history'

export function Layout({ screen, navigate, children }: {
  screen: Screen; navigate: (screen: Screen) => void; children: ReactNode
}) {
  const tabs = [['home', 'ホーム'], ['collection', 'コレクション'], ['records', 'キャリア記録']] as const
  return (
    <div className="app" data-screen={screen}>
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

export function EuroAmount({ millions }: { millions: number }) {
  if (millions === 0) return <>—</>
  return <>{Math.round(millions * 100).toLocaleString('ja-JP')} <small className="currency-unit">万ユーロ</small></>
}
