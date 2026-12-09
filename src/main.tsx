import { StrictMode, useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Layout, type Screen } from './components/Layout.tsx'
import { SeasonReveal } from './components/SeasonReveal.tsx'
import { ACHIEVEMENTS } from './data/achievements.ts'
import { RATING_LABELS } from './data/labels.ts'
import { RATING_KEYS } from './types/game.ts'
import { signed } from './components/SpinRatings.tsx'
import { Walkout } from './components/Walkout.tsx'
import { completedWalkout, REVEAL_TIMINGS, SPIN_INTERVAL, type WalkoutCue } from './presentation/spin.ts'
import { MOTION_KEY, motionTime, readMotionMode, useReducedMotion, type MotionMode } from './presentation/motion.ts'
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
  const resumeAt = useRef(0)
  const main = useRef<HTMLElement>(null)
  const { active } = data
  const [cue, setCue] = useState<WalkoutCue>()
  const [freshAge, setFreshAge] = useState<number>()
  const [heldAge, setHeldAge] = useState<number>()
  const [motionMode, setMotionMode] = useState(readMotionMode)
  const reducedMotion = useReducedMotion()
  const mode = reducedMotion ? 'off' : motionMode
  const motion = mode !== 'off'

  function changeMotion(nextMode: MotionMode) {
    setMotionMode(nextMode)
    setFreshAge(undefined)
    try { localStorage.setItem(MOTION_KEY, nextMode) } catch { /* Keep the session setting. */ }
  }

  function finishWalkout() {
    resumeAt.current = performance.now() + SPIN_INTERVAL
    setCue(undefined)
    setHeldAge(undefined)
    const nextControl = main.current?.querySelector<HTMLElement>('.spin-button:not([data-pending])') ??
      main.current?.querySelector<HTMLElement>('h1')
    requestAnimationFrame(() => nextControl?.focus({ preventScroll: true }))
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
      setHeldAge(undefined)
      setNotice(loaded.recovered ? STORAGE_RECOVERED : '')
    }
    window.addEventListener('storage', sync)
    return () => window.removeEventListener('storage', sync)
  }, [])

  function commit(previous: Career | null, transition: () => Career, action?: 'choice' | 'spin') {
    if (current.current.active !== previous || action === 'spin' && performance.now() < resumeAt.current) return
    const next = transition()
    if (next === previous) return
    const previouslyUnlocked = current.current.unlocked
    const updated = updateCareer(current.current, next)
    current.current = updated
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify(updated))
      setNotice('')
    } catch {
      setNotice(STORAGE_FAILURE)
    }
    setData(updated)
    const walkout = action && previous ? completedWalkout(previous, next, action, updated.completed.find(row => row.id === next.id)) : undefined
    const recent = action === 'spin' ? next.seasons.at(-1) : undefined
    const rare = recent?.spin?.card.rarity === 'SSR' || recent?.spin?.card.rarity === 'UR'
    const earned = ACHIEVEMENTS.filter(row => !('secret' in row) && updated.unlocked.includes(row.id) && !previouslyUnlocked.includes(row.id))
    setCue(walkout && { ...walkout, achievement: earned.length ? `新規実績 ${earned.map(row => row.name).join('・')}` : walkout.achievement })
    setHeldAge(!walkout && rare ? recent?.age : undefined)
    setFreshAge(motion && !walkout && !rare ? recent?.age : undefined)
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
    setHeldAge(undefined)
    setScreen(next)
  }

  function openHistory(id?: string) {
    setArchiveId(id)
    navigate('history')
  }

  const result = active?.phase === 'finished' ? data.completed.find(row => row.id === active.id) : undefined
  const last = active?.seasons.at(-1)
  const heldSeason = heldAge !== undefined && last?.age === heldAge ? last : undefined
  const spin = cue && cue.kind !== 'madrid' ? last?.spin : undefined
  useEffect(() => {
    if (freshAge === undefined || last?.age !== freshAge || !last.spin) return
    const timeout = setTimeout(() => setFreshAge(undefined), motionTime(REVEAL_TIMINGS[last.spin.card.rarity], mode))
    return () => clearTimeout(timeout)
  }, [freshAge, last, mode])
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
            freshAge={freshAge} mode={mode} motionMode={motionMode} changeMotion={changeMotion} skip={() => setFreshAge(undefined)}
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
    {cue && <Walkout cue={cue} mode={mode} onFinish={finishWalkout}>
      {spin && <p>今季の能力変動 {RATING_KEYS.filter(key => spin.after[key] !== spin.before[key])
        .map(key => `${RATING_LABELS[key]} ${signed(spin.after[key] - spin.before[key])}`).join(' · ') || '±0'}</p>}
    </Walkout>}
    {heldSeason?.spin && <SeasonReveal season={heldSeason} card={heldSeason.spin.card} mode={mode}
      newUnlocks={result?.newAchievements ?? data.earnedInActive} onFinish={finishWalkout} />}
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
