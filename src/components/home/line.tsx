"use client"
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react"
import { Duck, type Pose } from "../brand"
import { CallScreen, Phone, ServedScreen, WaitScreen } from "../phone"
import { cn } from "../ui"

/** Front of the line first. Puddle is last, and the phone is Puddle's. */
const LINE: [before: Pose, after: Pose][] = [["chick1", "chick2"], ["chick1", "chick2"], ["ticket", "done"]]
const ME = LINE.length - 1, END = 4.15

/**
 * The first screen. It stays in place while the page scrolls, and the scroll moves the line: each duck swims to the phone,
 * is served behind it and comes out on the other side. `--o` is how many places a duck still has to go; the CSS turns that into a position.
 */
export function Line({ children }: { children: ReactNode }) {
  const root = useRef<HTMLElement>(null), ducks = useRef<(HTMLDivElement | null)[]>([]), [moved, setMoved] = useState(0)
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)")
    let now = 0, frame = 0
    const draw = () => {
      const el = root.current!, far = el.offsetHeight - innerHeight
      const want = calm.matches || far <= 0 ? 0 : Math.min(1, Math.max(0, -el.getBoundingClientRect().top / far)) * END
      now += (want - now) * 0.16
      if (Math.abs(want - now) < 0.002) now = want
      ducks.current.forEach((d, i) => d?.style.setProperty("--o", String(i + 1 - now)))
      setMoved(Math.round(now * 2) / 2) // the phone only changes on half steps
      frame = now === want ? 0 : requestAnimationFrame(draw)
    }
    const wake = () => { frame ||= requestAnimationFrame(draw) }
    wake(); addEventListener("scroll", wake, { passive: true }); addEventListener("resize", wake)
    return () => { cancelAnimationFrame(frame); removeEventListener("scroll", wake); removeEventListener("resize", wake) }
  }, [])
  const left = ME + 1 - moved, screen = left >= 1 ? "wait" : left > -0.5 ? "call" : "served", ahead = Math.min(ME, Math.max(0, Math.ceil(left) - 1))
  return <section ref={root} className="relative h-[300svh] motion-reduce:h-auto">
    <div className="pond-sky sticky top-0 flex h-svh min-h-[35rem] flex-col overflow-hidden">
      {children}
      <div className="pond-stage relative mt-6 flex-1 sm:mt-8">
        {LINE.map(([before, after], i) => <div key={i} ref={(e) => { ducks.current[i] = e }} aria-hidden style={{ "--o": i + 1 } as CSSProperties} className={cn("swimmer", i === ME && "swimmer-me")}>
          <div className="animate-bob" style={{ animationDelay: `${i * -0.9}s` }}>{[before, after].map((p, k) => <Duck key={k} soon={!k} pose={p} className={cn("w-full transition-opacity duration-300", k && "absolute inset-0", (moved > i + 1 ? 1 : 0) !== k && "opacity-0")} />)}</div>
        </div>)}
        <div className="pond-phone"><Phone label={screen === "wait" ? `A phone showing ticket B-042, ${ahead ? `${ahead} ahead` : "next in line"}` : screen === "call" ? "A phone showing that it is B-042's turn" : "A phone showing that B-042 is being served"}>
          {(["wait", "call", "served"] as const).map((s) => <div key={s} className={cn("absolute inset-0 transition-[opacity,transform] duration-500 ease-settle", s !== screen && "translate-y-4 opacity-0")}>{s === "wait" ? <WaitScreen ahead={ahead} wait={`${ahead * 4} to ${ahead * 6} min`} /> : s === "call" ? <CallScreen /> : <ServedScreen />}</div>)}
        </Phone></div>
        <svg aria-hidden viewBox="0 0 2400 90" preserveAspectRatio="none" className="wave wave-back"><path d="M0 34C100 8 200 8 300 34S500 60 600 34S800 8 900 34S1100 60 1200 34S1400 8 1500 34S1700 60 1800 34S2000 8 2100 34S2300 60 2400 34V90H0z" /></svg>
        <svg aria-hidden viewBox="0 0 2400 90" preserveAspectRatio="none" className="wave wave-front"><path d="M0 40C100 62 200 62 300 40S500 18 600 40S800 62 900 40S1100 18 1200 40S1400 62 1500 40S1700 18 1800 40S2000 62 2100 40S2300 18 2400 40V90H0z" /></svg>
      </div>
    </div>
  </section>
}
