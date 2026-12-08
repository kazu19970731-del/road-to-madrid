import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import './styles.css'

function TitleScreen() {
  const [hasStarted, setHasStarted] = useState(false)

  return (
    <main className="title-screen">
      <div className="stadium" aria-hidden="true">
        <div className="stands" />
        <div className="floodlight floodlight-left" />
        <div className="floodlight floodlight-right" />
        <div className="turf">
          <div className="pitch">
            <div className="penalty-area" />
            <div className="center-circle" />
          </div>
        </div>
      </div>
      <section className="intro" aria-labelledby="game-title">
        <p className="credit">まいにちマドリディスタ</p>
        <h1 id="game-title" lang="en">ROAD TO <span>MADRID</span></h1>
        <p className="description">
          選手として、マドリードを目指す。<br />
          サッカー選手人生シミュレーション。
        </p>
        <button type="button" onClick={() => setHasStarted(true)}>開始する</button>
        <p className="status" role="status">
          {hasStarted && 'ゲーム本編は開発中です。'}
        </p>
      </section>
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('App root element was not found')

createRoot(root).render(
  <StrictMode>
    <TitleScreen />
  </StrictMode>,
)
