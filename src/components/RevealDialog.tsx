import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'

export function RevealDialog({ duration, label, kind, children, onFinish, continueLabel = '次へ' }: {
  duration: number; label: string; kind: string; children: ReactNode; onFinish: () => void; continueLabel?: string
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const action = useRef<HTMLButtonElement>(null)
  const [revealed, setRevealed] = useState(false)
  const [artReady, setArtReady] = useState(false)
  const ready = revealed || duration === 0

  useEffect(() => {
    const entry = dialog.current
    entry?.showModal()
    return () => entry?.close()
  }, [])

  useEffect(() => {
    if (!duration) return
    const images = Array.from(dialog.current?.querySelectorAll('img') ?? [])
    let active = true
    const begin = () => { if (active) setArtReady(true) }
    const deadline = setTimeout(begin, 650)
    void Promise.allSettled(images.map(image => image.decode())).then(() => {
      clearTimeout(deadline)
      begin()
    })
    return () => { active = false; clearTimeout(deadline) }
  }, [duration])

  useEffect(() => {
    if (!ready && artReady) {
      const timer = setTimeout(() => setRevealed(true), duration)
      return () => clearTimeout(timer)
    }
    if (ready) action.current?.focus({ preventScroll: true })
  }, [artReady, duration, ready])

  return <dialog ref={dialog} className="walkout" data-walkout={kind} data-revealed={ready} data-preparing={!ready && !artReady}
    aria-label={label} style={{ '--walkout-time': `${duration}ms` } as CSSProperties}
    onKeyDown={event => {
      if (event.repeat && (event.key === 'Enter' || event.key === ' ')) event.preventDefault()
    }}
    onCancel={event => { event.preventDefault(); if (!ready) setRevealed(true); else if (kind === 'detail') onFinish() }}
    onClick={() => { if (!ready) setRevealed(true) }}>
    <div className="walkout-stage">
      {children}
      <div className="walkout-action">
        {ready ? <button key="continue" ref={action} type="button" className="primary" onClick={event => {
          event.stopPropagation()
          if (event.detail < 2) onFinish()
        }}>{continueLabel}</button> :
          <button key="skip" ref={action} type="button" autoFocus className="secondary"
            onClick={event => { event.stopPropagation(); setRevealed(true) }}>演出をスキップ</button>}
      </div>
    </div>
  </dialog>
}
