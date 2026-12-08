import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layout, type Screen } from './components/Layout.tsx'
import { continueCareer, createCareer, playStage } from './engine/career.ts'
import { CareerScreen } from './screens/Career.tsx'
import { CareerResultScreen, Collection, Records } from './screens/Records.tsx'
import { CreatePlayer, Home } from './screens/Start.tsx'
import { loadSave, newSave, SAVE_KEY, updateCareer } from './storage/save.ts'
import type { Career, Profile } from './types/game.ts'
import './styles.css'

const STORAGE_FAILURE = 'このブラウザに保存できません。タブを閉じる前にブラウザの保存設定を確認してください。'
const STORAGE_RECOVERED = 'セーブデータを一部読み込めませんでした。読み取れた実績と記録を表示しています。'

function readInitialSave() {
  try {
    const loaded = loadSave(localStorage.getItem(SAVE_KEY))
    return { data: loaded.data, notice: loaded.recovered ? STORAGE_RECOVERED : '' }
  } catch {
    return { data: newSave(), notice: STORAGE_FAILURE }
  }
}

function App() {
  const [initial] = useState(readInitialSave)
  const [data, setData] = useState(initial.data)
  const [screen, setScreen] = useState<Screen>('home')
  const [notice, setNotice] = useState(initial.notice)
  const current = useRef(data)
  const main = useRef<HTMLElement>(null)
  const { active } = data

  useEffect(() => {
    main.current?.querySelector('h1')?.focus()
  }, [screen, active?.phase, active?.stage])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== SAVE_KEY) return
      const loaded = loadSave(event.newValue)
      current.current = loaded.data
      setData(loaded.data)
      setNotice(loaded.recovered ? STORAGE_RECOVERED : '')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function commit(previous: Career | null, next: Career) {
    if (current.current.active !== previous || next === previous) return
    const updated = updateCareer(current.current, next)
    current.current = updated
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      setNotice('')
    } catch {
      setNotice(STORAGE_FAILURE)
    }
    setData(updated)
  }

  function create(profile: Profile) {
    if (active && active.phase !== 'finished') return
    const [seed, salt] = crypto.getRandomValues(new Uint32Array(2))
    commit(active, createCareer(profile, seed, `${Date.now()}-${seed}-${salt}`))
    setScreen('career')
  }

  const result = active?.phase === 'finished' ? data.completed.find(row => row.id === active.id) : undefined

  return (
    <Layout screen={screen} navigate={setScreen}>
      <main ref={main}>
        {notice && <p role="status" className="notice">{notice}</p>}
        {(screen === 'home' || (screen === 'career' && !active)) &&
          <Home active={active} start={() => setScreen('create')} resume={() => setScreen('career')} />}
        {screen === 'create' && <CreatePlayer onCreate={create} />}
        {screen === 'career' && active && (result
          ? <CareerResultScreen result={result} unlocked={data.unlocked} replay={() => setScreen('create')}
            openCollection={() => setScreen('collection')} />
          : <CareerScreen career={active} next={() => commit(active, continueCareer(active))}
            play={choice => commit(active, playStage(active, choice))} />)}
        {screen === 'collection' && <Collection unlocked={data.unlocked} />}
        {screen === 'records' && <Records data={data} />}
      </main>
    </Layout>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('App root element was not found')

createRoot(root).render(<StrictMode><App /></StrictMode>)
