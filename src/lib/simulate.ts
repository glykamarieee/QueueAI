export type Scenario = { counters: number; perHour: number; serviceSeconds: number; sdSeconds: number; waiting: number; hours: number }
export type Outcome = { averageWait: number; p90Wait: number; longestQueue: number; busy: number; leftWaiting: number }

/** Small seeded generator, so the same inputs always give the same answer. */
function random(seed: number) {
  let a = seed
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/**
 * Plays the queue forward many times: people arrive at random around the given
 * rate, visits vary in length, and the first free counter takes the next person.
 */
export function simulate(s: Scenario, runs = 200): Outcome {
  const end = s.hours * 3600
  const cv2 = (s.sdSeconds / s.serviceSeconds) ** 2
  const sigma = Math.sqrt(Math.log(1 + cv2)), mu = Math.log(s.serviceSeconds) - sigma ** 2 / 2
  const waits: number[] = []
  let longest = 0, busy = 0, left = 0
  for (let run = 0; run < runs; run++) {
    const next = random(run + 1)
    const visit = () => Math.exp(mu + sigma * Math.sqrt(-2 * Math.log(1 - next())) * Math.cos(2 * Math.PI * next()))
    const arrivals = Array<number>(s.waiting).fill(0)
    if (s.perHour > 0) for (let t = 0; ;) {
      t += (-Math.log(1 - next()) * 3600) / s.perHour
      if (t >= end) break
      arrivals.push(t)
    }
    const free = Array<number>(s.counters).fill(0)
    const starts: number[] = []
    for (const at of arrivals) {
      let c = 0
      for (let i = 1; i < free.length; i++) if (free[i] < free[c]) c = i
      const start = Math.max(at, free[c])
      if (start >= end) { left++; waits.push(end - at); starts.push(Infinity); continue }
      const length = visit()
      free[c] = start + length
      busy += Math.min(end, start + length) - start
      starts.push(start)
      waits.push(start - at)
    }
    let peak = 0
    for (let i = 0, served = 0; i < arrivals.length; i++) {
      while (served < i && starts[served] <= arrivals[i]) served++
      peak = Math.max(peak, i + 1 - served - (starts[i] <= arrivals[i] ? 1 : 0))
    }
    longest += peak
  }
  waits.sort((a, b) => a - b)
  return {
    averageWait: waits.length ? waits.reduce((a, b) => a + b, 0) / waits.length : 0,
    p90Wait: waits[Math.floor(waits.length * 0.9)] ?? 0,
    longestQueue: longest / runs, busy: busy / (runs * s.counters * end), leftWaiting: left / runs,
  }
}

/** Fewest counters that keep 9 in 10 people under the target wait, or null above 20. */
export function countersNeeded(s: Omit<Scenario, "counters">, targetSeconds: number) {
  for (let counters = 1; counters <= 20; counters++) if (simulate({ ...s, counters }, 60).p90Wait <= targetSeconds) return counters
  return null
}
