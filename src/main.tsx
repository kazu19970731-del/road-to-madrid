import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layout, type Screen } from './components/Layout.tsx'
import { Walkout } from './components/Walkout.tsx'
import { completedWalkout, type WalkoutCue } from './presentation/spin.ts'
import { useReducedMotion } from './presentation/motion.ts'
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
  const [cue, setCue] = useState<WalkoutCue>()
  const [freshAge, setFreshAge] = useState<number>()
  const [motionEnabled, setMotionEnabled] = useState(true)
  const reducedMotion = useReducedMotion()
  const motion = motionEnabled && !reducedMotion

  useEffect(() => {
    if (!motion) {
      setFreshAge(undefined)
      setCue(undefined)
    }
  }, [motion])

  function toggleMotion() {
    setMotionEnabled(enabled => !enabled)
    setFreshAge(undefined)
    setCue(undefined)
  }

  function finishWalkout() {
    setCue(undefined)
    const nextControl = main.current?.querySelector<HTMLElement>('.spin-button:not([data-pending])') ??
      main.current?.querySelector<HTMLElement>('h1')
    nextControl?.focus({ preventScroll: true })
  }

  useEffect(() => {
    main.current?.querySelector('h1')?.focus()
  }, [screen, active?.phase])

  useEffect(() => {
    function sync(event: StorageEvent) {
      if (event.key !== SAVE_KEY) return
      const loaded = loadSave(event.newValue)
      current.current = loaded.data
      setData(loaded.data)
      setFreshAge(undefined)
      setCue(undefined)
      setNotice(loaded.recovered ? STORAGE_RECOVERED : '')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function commit(previous: Career | null, transition: () => Career, action?: 'choice' | 'spin') {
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
    const walkout = motion && action && previous ? completedWalkout(previous, next, action, updated.completed.find(row => row.id === next.id)) : undefined
    setCue(walkout)
    setFreshAge(motion && !walkout && action === 'spin' ? next.seasons.at(-1)?.age : undefined)
  }

  function create(profile: Profile) {
    if (active && active.phase !== 'finished') return
    commit(active, () => {
      const [seed, salt] = crypto.getRandomValues(new Uint32Array(2))
      return createCareer(profile, seed, `${Date.now()}-${seed}-${salt}`)
    })
    setScreen('career')
  }

  function navigate(next: Screen) {
    setFreshAge(undefined)
    setCue(undefined)
    setScreen(next)
  }

  function openHistory(id?: string) {
    setArchiveId(id)
    navigate('history')
  }

  const result = active?.phase === 'finished' ? data.completed.find(row => row.id === active.id) : undefined
  const archive = archiveId ? data.completed.find(row => row.id === archiveId) : undefined

  return <>
    <Layout screen={screen} navigate={navigate}>
      <main ref={main}>
        {notice && <p role="status" className="notice">{notice}</p>}
        {(screen === 'home' || (screen === 'career' && !active)) &&
          <Home active={active} start={() => navigate('create')} resume={() => navigate('career')} />}
        {screen === 'create' && <CreatePlayer onCreate={create} />}
        {screen === 'career' && active && (result
          ? <CareerResultScreen result={result} unlocked={data.unlocked} replay={() => navigate('create')}
            openCollection={() => navigate('collection')} openHistory={() => openHistory()} lastSeason={active.seasons.at(-1)}
            animate={motion && freshAge !== undefined && freshAge === active.seasons.at(-1)?.age}
            onSkip={() => setFreshAge(undefined)} />
          : <CareerScreen career={active} newUnlocks={data.earnedInActive}
            freshAge={freshAge} motion={motion} toggleMotion={toggleMotion}
            onStart={() => commit(active, () => startCareer(active))}
            onSpin={age => commit(active, () => spinSeason(active, age), 'spin')}
            onChoose={choice => commit(active, () => chooseCareer(active, choice), 'choice')}
            onHistory={() => openHistory()} />)}
        {screen === 'collection' && <Collection unlocked={data.unlocked} />}
        {screen === 'records' && <Records data={data} openHistory={openHistory} />}
        {screen === 'history' && <HistoryScreen
          history={archiveId ? archive?.history : active ? archiveHistory(active) : undefined}
          profile={archiveId ? archive?.profile : active?.player}
          story={archiveId ? archive?.story : result?.story}
          result={archiveId ? archive : result}
          back={() => navigate(archiveId ? 'records' : 'career')} />}
      </main>
    </Layout>
    {motion && cue && <Walkout cue={cue} onFinish={finishWalkout} />}
  </>
}

const root = document.getElementById('root')
if (!root) throw new Error('App root element was not found')

const view = createRoot(root)
if ((import.meta.env.DEV || __RTM_PRIVATE_PREVIEW__) && window.location.pathname.replace(/\/$/, '') === '/__dev/visuals') {
  void import('./screens/VisualPreview.tsx').then(({ VisualPreview }) => view.render(<StrictMode><VisualPreview /></StrictMode>))
} else {
  view.render(<StrictMode><App /></StrictMode>)
}
