import { useCallback, useEffect, useId, useRef } from 'react'
import type { CSSProperties } from 'react'
import { EVENT_ART, MOMENT_ART, STAGE_BACKGROUNDS, WALKOUT_ART } from '../presentation/art.ts'
import { WALKOUT_TIMINGS, type WalkoutCue } from '../presentation/spin.ts'
import { StageArt } from './EventVisual.tsx'

function Tunnel() {
  return <svg className="walkout-tunnel" viewBox="0 0 720 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true" fill="none">
    <path d="M-90-80 305 230m505-310-395 310M-210 680 305 334m625 346L415 334M-95 531l400-218m510 218L415 313"
      stroke="#7e8b9c" strokeWidth="3" opacity=".64" />
    <path d="M76 600V36h568v564M154 536V104h412v432M219 466V157h282v309M269 409V194h182v215"
      stroke="#bbc8d6" strokeWidth="2" opacity=".37" />
    <path d="M219 164h282M269 200h182M299 227h122M312 244h96"
      stroke="#f3db9c" strokeWidth="3" opacity=".78" />
    <path d="M286 414h148m-184 25h220m-269 32h318m-382 42h446m-528 55h610"
      stroke="#718499" opacity=".5" />
  </svg>
}

function WalkoutMark({ kind }: { kind: WalkoutCue['kind'] }) {
  const fill = useId()
  return <svg viewBox="0 0 232 235" className="walkout-mark" aria-hidden="true">
    <defs>
      <linearGradient id={fill} x2="1" y2="1" gradientUnits="objectBoundingBox">
        {kind === 'madrid' ? <>
          <stop stopColor="#ffffff" /><stop offset=".45" stopColor="#f5f2e9" /><stop offset="1" stopColor="#98a7bd" />
        </> : <>
          <stop stopColor="#fff1b9" /><stop offset=".53" stopColor="#d4a653" /><stop offset=".79" stopColor="#815324" /><stop offset="1" stopColor="#f4d58b" />
        </>}
      </linearGradient>
    </defs>
    {kind === 'madrid' ? <>
      <path d="M76 45l24-14h32l24 14 33 41-22 23-14-9 5 96H74l5-96-14 9-22-23Z"
        fill={`url(#${fill})`} stroke="#f2deaa" strokeWidth="2" />
      <path d="M100 31c0 20 32 20 32 0M77 48l-15 28m93-28 15 28M75 187h82M78 106l4-21m71 21-3-21"
        fill="none" stroke="#9a7a43" strokeWidth="2" />
      <path d="m134 65 7 5-2 8h-10l-2-8Z" fill="#ae8f59" />
      <path d="M94 92h44M102 98h28" stroke="#253954" strokeWidth="2" opacity=".45" />
    </> : <>
      <path d="M113 16 155 61l-10 42-29 23-29-23-10-42Z" fill={`url(#${fill})`} stroke="#fae3a4" strokeWidth="2" />
      <path d="m113 16 18 45-8 47-7 18m39-65-24 0-54 0m36-45L99 61l9 47 8 18"
        stroke="#fff1c6" fill="none" opacity=".65" />
      <path d="m99 124 17 12 17-12-9 27 19 23H89l19-23Z" fill={`url(#${fill})`} />
      <path d="M83 174h66l13 19v11H70v-11Z" fill={`url(#${fill})`} stroke="#e6c888" />
      <path d="M79 192h74" stroke="#f6e2aa" strokeWidth="2" />
    </>}
  </svg>
}

export function Walkout({ cue, onFinish }: { cue: WalkoutCue; onFinish: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const finish = useRef(onFinish)
  finish.current = onFinish
  const titleId = useId()
  const duration = WALKOUT_TIMINGS[cue.kind]
  const intro = cue.kind === 'madrid' || cue.kind === 'award' ? WALKOUT_ART[cue.kind] : undefined
  const feature = cue.kind === 'madrid' ? MOMENT_ART.presentation : cue.kind === 'legend' ? MOMENT_ART.farewell : MOMENT_ART[cue.kind]
  const background = cue.kind === 'madrid' || cue.kind === 'debut' ? STAGE_BACKGROUNDS.tunnel
    : cue.kind === 'award' || cue.kind === 'legend' ? STAGE_BACKGROUNDS.award : STAGE_BACKGROUNDS.stadium
  const common = intro?.feature ?? EVENT_ART[cue.kind === 'europe' ? 'trophy' : cue.kind === 'farewell' || cue.kind === 'legend' ? 'retirement' : cue.kind === 'debut' ? 'madrid' : 'remontada']
  const title = {
    madrid: 'WELCOME TO MADRID', award: '世界最優秀選手賞受賞', remontada: '運命の92分48秒',
    europe: '欧州制覇', farewell: 'レジェンドの引退', debut: 'マドリード初出場', legend: 'レジェンド認定',
  }[cue.kind]
  const dismiss = useCallback(() => {
    const entry = dialog.current
    if (!entry?.open) return
    entry.close()
    finish.current()
  }, [])

  useEffect(() => {
    const entry = dialog.current
    entry?.showModal()
    const timeout = setTimeout(dismiss, duration)
    return () => {
      clearTimeout(timeout)
      entry?.close()
    }
  }, [dismiss, duration])

  return <dialog ref={dialog} className="walkout" data-walkout={cue.kind} aria-labelledby={titleId}
    style={{ '--walkout-time': `${duration}ms` } as CSSProperties}
    onCancel={event => { event.preventDefault(); dismiss() }}>
    <div className="walkout-stage">
      <div className="walkout-scene" aria-hidden="true">
        {cue.kind === 'madrid' && <Tunnel />}
        <StageArt key={background} path={background} className="art-image walkout-background" />
        {cue.recognition && <StageArt path={STAGE_BACKGROUNDS.award} className="art-image walkout-recognition" />}
        <span className="walkout-beam" />
      </div>
      <div className="walkout-content">
        <div className={`walkout-art${intro ? ' walkout-art-staged' : ''}`}>
          {intro && <StageArt path={intro.feature} className="art-image walkout-mark walkout-picture walkout-intro" />}
          <StageArt path={feature} alternate={common} className="art-image walkout-mark walkout-picture walkout-finale"
            fallback={<WalkoutMark kind={cue.kind} />} />
        </div>
        <div className="walkout-copy">
          {cue.kind === 'award' && <p className="eyebrow" lang="en">WORLD PLAYER OF THE YEAR</p>}
          <h2 id={titleId} lang={cue.kind === 'madrid' ? 'en' : 'ja'}>
            {title}
          </h2>
          <p className="walkout-player">{cue.player}</p>
          <p className="walkout-detail">{cue.club} · {cue.age}歳{cue.kind === 'madrid' && 'で加入'}</p>
          {cue.detail && <p className="walkout-detail">{cue.detail}</p>}
          {cue.achievement && <p className="walkout-detail">{cue.achievement}</p>}
        </div>
      </div>
      <button type="button" autoFocus className="secondary walkout-skip" onClick={dismiss}>演出をスキップ</button>
    </div>
  </dialog>
}
