import { useState, type ReactNode } from 'react'
import { eventArtPaths, type VisualId } from '../presentation/art.ts'

const presentFiles = new Set(__RTM_ART_FILES__)

function ArtImage({ paths, fallback, className = 'art-image', loading }: {
  paths: readonly string[]; fallback: ReactNode; className?: string; loading?: "lazy"
}) {
  const [failed, setFailed] = useState<string[]>([])
  const source = paths.find(path => presentFiles.has(path) && !failed.includes(path))
  return source ? <img className={className} src={source} alt="" decoding="async" loading={loading}
    onError={() => setFailed(previous => [...previous, source])} /> : fallback
}

const signs: Record<VisualId, string> = {
  injury: 'M12 4h8v9h9v8h-9v9h-8v-9H3v-8h9z',
  comeback: 'M6 15a11 11 0 1 1 0 8M4 7v9h9',
  growth: 'M4 27h24M6 22l7-8 6 4 9-12m-8 0h8v8',
  awakening: 'M16 3l3 9 9 4-9 3-3 10-4-10-9-3 9-4z',
  match: 'M4 7h24v19H4zM16 7v19M4 12h5v9H4m24-9h-5v9h5m-9-4a3 3 0 1 0-6 0 3 3 0 1 0 6 0',
  goalkeeper: 'M10 27l-5-8 2-3 4 3V8l3-1 1 9V4h3l1 12 2-11 3 1-1 12 2-7 3 1-1 12-4 4z',
  comedy: 'M6 7h20v17l-10 5-10-5zM11 13h1m8 0h1m-10 5q5 6 10 0',
  private: 'M4 15L16 5l12 10v13H4zm9 13v-9h6v9',
  media: 'M4 9h24v18H4zm8 1 2-4h6l2 4m-1 8a5 5 0 1 0-10 0 5 5 0 1 0 10 0',
  money: 'M5 9h22v15H5zm4 7h1m12 0h1m-7-4-2 4 2 4 2-4z',
  national: 'M8 29V5m0 2c7-7 11 5 18 0v13c-7 5-11-7-18 0',
  transfer: 'M4 11h23l-6-6M28 21H5l6 6',
  madrid: 'M5 8l6 5 5-8 5 8 6-5-4 16H9zm4 20h14',
  award: 'M16 4l4 7 8 1-6 6 1 8-7-4-7 4 2-8-7-6 8-1z',
  trophy: 'M10 5h12v10a6 6 0 0 1-12 0zm0 3H5v4a5 5 0 0 0 5 5m12-9h5v4a5 5 0 0 1-5 5m-6 4v6m-6 0h12',
  captain: 'M4 10h24v14H4zM20 14h-5l-2 3 2 3h5',
  retirement: 'M6 27h20M9 24a7 7 0 0 1 14 0M16 5v4m-9 2 3 3m15-3-3 3',
  remontada: 'M16 6a12 12 0 1 1-11 7m11-3V3m0 9v6l5 2M4 6v8h7',
  golf: 'M8 26V5l15 5-15 5m13 9h.1M4 28h24',
  food: 'M5 7v8q0 4 4 4m4-12v8q0 4-4 4m0-12v22m13 0V7l5 3v11h-5',
}

function EventGlyph({ visual }: { visual: VisualId }) {
  return <svg className="event-glyph" viewBox="0 0 48 54" fill="none" aria-hidden="true">
    <path d="M24 4 42 14v24L24 49 6 38V14Z" className="glyph-outline" />
    <path d="M8 17 24 8l16 9M11 37l13 8 13-8" className="glyph-trim" />
    <path d={signs[visual]} transform="translate(11 14) scale(.81)" stroke="currentColor"
      strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
}

export function EventVisual({ visual, eventId, lazy, special }: { visual: VisualId; eventId?: string; lazy?: boolean; special?: string }) {
  const common = eventArtPaths(eventId, visual)
  const paths = special ? [special, ...common] : common
  return <div className="event-visual" data-art={visual} data-illustrated={paths.some(path => presentFiles.has(path))} aria-hidden="true">
    <ArtImage key={eventId ?? visual} paths={paths} loading={lazy ? "lazy" : undefined} fallback={<EventGlyph visual={visual} />} />
  </div>
}

export function StageArt({ path, alternate, fallback = null, className }: { path: string; alternate?: string; fallback?: ReactNode; className?: string }) {
  return <ArtImage paths={alternate ? [path, alternate] : [path]} fallback={fallback} className={className} />
}
