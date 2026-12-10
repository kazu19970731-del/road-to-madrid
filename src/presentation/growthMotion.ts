import { useEffect, useState } from 'react'

export function useGrowthProgress(age: number | undefined, duration: number) {
  const [frame, setFrame] = useState<{ age: number; progress: number }>()
  useEffect(() => {
    if (age === undefined || duration === 0) return
    const start = performance.now()
    let request = requestAnimationFrame(function tick(now) {
      const progress = Math.max(0, Math.min(1, (now - start) / duration))
      setFrame({ age, progress })
      if (progress < 1) request = requestAnimationFrame(tick)
    })
    return () => cancelAnimationFrame(request)
  }, [age, duration])
  return age === undefined || duration === 0 ? 1 : frame?.age === age ? frame.progress : 0
}
