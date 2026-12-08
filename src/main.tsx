import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layout, type Screen } from './components/Layout.tsx'
import { chooseCareer, createCareer, spinSeason, startCareer } from './engine/career.ts'
import { CareerScreen } from './screens/Career.tsx'
import { HistoryScreen } from './screens/History.tsx'
import { CareerResultScreen, Collection, Records } from './screens/Records.tsx'
import { CreatePlayer, Home } from './screens/Start.tsx'
import { archiveHistory, loadSave, newSave, SAVE_KEY, updateCareer } from './storage/save.ts'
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
  const [archiveId, setArchiveId] = useState<string>()
  const [notice, setNotice] = useState(initial.notice)
  const current = useRef(data)
  const main = useRef<HTMLElement>(null)
  const { active } = data

  useEffect(() => {
    main.current?.querySelector('h1')?.focus()
  }, [screen, active?.phase])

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

  function commit(previous: Career | null, transition: () => Career) {
    if (current.current.active !== previous) return
    const next = transition()
    if (next === previous) return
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
    commit(active, () => {
      const [seed, salt] = crypto.getRandomValues(new Uint32Array(2))
      return createCareer(profile, seed, `${Date.now()}-${seed}-${salt}`)
    })
    setScreen('career')
  }

  function openHistory(id?: string) {
    setArchiveId(id)
    setScreen('history')
  }

  const result = active?.phase === 'finished' ? data.completed.find(row => row.id === active.id) : undefined
  const archive = archiveId ? data.completed.find(row => row.id === archiveId) : undefined

  return (
    <Layout screen={screen} navigate={setScreen}>
      <main ref={main}>
        {notice && <p role="status" className="notice">{notice}</p>}
        {(screen === 'home' || (screen === 'career' && !active)) &&
          <Home active={active} start={() => setScreen('create')} resume={() => setScreen('career')} />}
        {screen === 'create' && <CreatePlayer onCreate={create} />}
        {screen === 'career' && active && (result
          ? <CareerResultScreen result={result} unlocked={data.unlocked} replay={() => setScreen('create')}
            openCollection={() => setScreen('collection')} openHistory={() => openHistory()} lastSeason={active.seasons.at(-1)} />
          : <CareerScreen career={active} newUnlocks={data.earnedInActive}
            onStart={() => commit(active, () => startCareer(active))}
            onSpin={age => commit(active, () => spinSeason(active, age))}
            onChoose={choice => commit(active, () => chooseCareer(active, choice))}
            onHistory={() => openHistory()} />)}
        {screen === 'collection' && <Collection unlocked={data.unlocked} />}
        {screen === 'records' && <Records data={data} openHistory={openHistory} />}
        {screen === 'history' && <HistoryScreen
          history={archiveId ? archive?.history : active ? archiveHistory(active) : undefined}
          profile={archiveId ? archive?.profile : active?.player}
          back={() => setScreen(archiveId ? 'records' : 'career')} />}
      </main>
    </Layout>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('App root element was not found')

createRoot(root).render(<StrictMode><App /></StrictMode>)
