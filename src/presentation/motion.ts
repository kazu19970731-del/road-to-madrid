import { useEffect, useState } from 'react'

export function useReducedMotion() {
  const [reduce, setReduce] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const query = matchMedia('(prefers-reduced-motion: reduce)')
    const changed = () => setReduce(query.matches)
    changed()
    query.addEventListener('change', changed)
    return () => query.removeEventListener('change', changed)
  }, [])
  return reduce
}

export type MotionMode = 'standard' | 'short' | 'off'
export const MOTION_KEY = 'road-to-madrid.motion'
export const MOTION_LABELS: Record<MotionMode, string> = { standard: '標準演出', short: '短縮演出', off: '演出なし' }

export function motionTime(milliseconds: number, mode: MotionMode) {
  return mode === 'off' ? 0 : mode === 'short' ? milliseconds / 2 : milliseconds
}

export function readMotionMode(): MotionMode {
  try {
    const value = localStorage.getItem(MOTION_KEY)
    if (value === 'short' || value === 'off') return value
  } catch { /* Settings remain available for this session. */ }
  return 'standard'
}
