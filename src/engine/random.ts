export interface Random {
  next(): number
  state(): number
}
export type RandomFactory = (state: number) => Random

export const seededRandom: RandomFactory = (seed) => {
  let state = seed >>> 0
  return {
    next() {
      state = (state + 0x6d2b79f5) >>> 0
      let value = Math.imul(state ^ (state >>> 15), state | 1)
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61)
      return ((value ^ (value >>> 14)) >>> 0) / 4294967296
    },
    state: () => state,
  }
}

export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value))
export const ability = (value: number) => clamp(Math.round(value), 1, 99)
export const roll = (rng: Random, percent: number) => rng.next() * 100 < clamp(percent, 0, 100)
export const integer = (rng: Random, min: number, max: number) => min + Math.floor(rng.next() * (max - min + 1))
export const between = (rng: Random, min: number, max: number) => min + rng.next() * (max - min)
export const sample = <T>(rng: Random, items: readonly T[]): T | undefined =>
  items.length ? items[integer(rng, 0, items.length - 1)] : undefined

export function weighted<T extends { chance: number }>(rng: Random, options: readonly T[]): T | undefined {
  const total = options.reduce((sum, option) => sum + option.chance, 0)
  if (total <= 0) return undefined
  let target = rng.next() * total
  for (const option of options) {
    target -= option.chance
    if (target < 0) return option
  }
  return undefined
}

/** Interpolate adjacent anchors, including both ends of the table. */
export function interpolate(value: number, anchors: readonly (readonly [number, number])[]): number {
  const right = anchors.findIndex(([point]) => value <= point)
  if (right < 0) return anchors[anchors.length - 1][1]
  if (right === 0) return anchors[0][1]
  const [a, start] = anchors[right - 1]
  const [b, end] = anchors[right]
  return start + (end - start) * (value - a) / (b - a)
}
