"use client"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Mark } from "@/components/brand"
import { Button, cn } from "@/components/ui"
import type { GuideKind } from "@/lib/roles"
import { createClient } from "@/lib/supabase/client"
import { isDark, watchTheme } from "@/lib/theme"
import type { Stage } from "@/three/stage"
import { STEPS } from "./steps"

const STILLS = ["print", "line", "call", "done"]
/** Four short moments. Skip, Back and Next always answer at once; the ticket catches up by itself. */
export function Welcome({ userId, name, kind, home, tour }: { userId: string; name: string | null; kind: GuideKind; home: string; tour: string }) {
  const router = useRouter(), steps = STEPS[kind], last = steps.length - 1
  const [step, setStep] = useState(0), [live, setLive] = useState(false)
  const canvas = useRef<HTMLCanvasElement>(null), stage = useRef<Stage | null>(null), show = useRef<(jump?: boolean) => void>(() => {}), title = useRef<HTMLHeadingElement>(null), from = useRef<{ x: number; y: number } | null>(null), moved = useRef(false)

  const move = (by: number) => setStep((s) => { const to = Math.min(last, Math.max(0, s + by)); if (to !== s) moved.current = true; return to })
  function leave(how: "done" | "skipped", to: string) {
    // The cookie keeps the welcome away for this session even if saving fails. The server then tries again.
    document.cookie = `welcome=${userId}.${how}; path=/; SameSite=Lax`
    void createClient().from("profiles").update({ welcome: how }).eq("id", userId).then(() => {}, () => {})
    router.replace(to)
  }

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.altKey || e.ctrlKey || e.metaKey) return
      if (e.key === "ArrowRight") move(1)
      if (e.key === "ArrowLeft") move(-1)
    }
    addEventListener("keydown", key)
    return () => removeEventListener("keydown", key)
  })
  const now = useRef(step)
  useEffect(() => { now.current = step; show.current(); if (moved.current) title.current?.focus({ preventScroll: true }) }, [step])
  useEffect(() => {
    const calm = matchMedia("(prefers-reduced-motion: reduce)")
    let ended = false, stop = () => {}
    async function start() {
      const [{ createStage }, { hasWebGL }, { poseFor }] = await Promise.all([import("@/three/stage"), import("@/three/kit"), import("./poses"), document.fonts.ready])
      if (ended || calm.matches || !hasWebGL()) return
      const s = createStage(canvas.current!, { dark: isDark() })
      stage.current = s
      show.current = (jump) => s.set(poseFor(now.current, innerWidth < 768), jump)
      const size = () => { s.size(); show.current(true) }
      const point = (e: PointerEvent) => { if (e.pointerType === "mouse") s.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1) }
      s.size()
      // The ticket prints out as the page opens.
      if (now.current === 0) s.set({ ...poseFor(0, innerWidth < 768), print: 0, slot: 1 }, true)
      show.current(); setLive(true)
      const unwatch = watchTheme(() => s.theme(isDark()))
      addEventListener("resize", size); addEventListener("pointermove", point, { passive: true })
      stop = () => { unwatch(); removeEventListener("resize", size); removeEventListener("pointermove", point); show.current = () => {}; s.dispose() }
    }
    void start()
    return () => { ended = true; stop() }
  }, [])

  const [heading, text] = steps[step], words = (step === last && name ? `${heading}, ${name}` : heading).split(" ")
  return (
    <div className="h-full touch-pan-y" onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => { const f = from.current; from.current = null; if (!f || e.pointerType === "mouse") return; const dx = e.clientX - f.x; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - f.y) * 1.5) move(dx < 0 ? 1 : -1) }}>
      <canvas ref={canvas} aria-hidden className={cn("absolute inset-0 size-full transition-opacity duration-500", live ? "opacity-100" : "opacity-0")} />
      {!live && <div aria-hidden className="absolute inset-x-0 top-16 flex h-[46%] justify-center md:inset-y-0 md:left-auto md:right-[6%] md:h-auto md:w-[44%] md:items-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- a small local picture that must appear at once */}
        <img key={step} src={`/stills/${STILLS[step]}.webp`} alt="" width={900} height={900} className="h-full w-auto animate-enter object-contain md:h-auto md:w-full" /></div>}

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-10 sm:pt-7">
        <span className="flex items-center gap-2.5 text-lg font-bold"><Mark className="size-9" />QueueAI</span>
        <Button variant="secondary" onClick={() => leave("skipped", home)}>Skip</Button>
      </div>
      <div className="absolute inset-x-0 bottom-0 px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-10 md:inset-y-0 md:flex md:w-[52%] md:max-w-3xl md:flex-col md:justify-center md:pb-0 lg:pl-[7vw]">
        <div className="rounded-[28px] bg-surface p-6 shadow-float md:rounded-none md:bg-transparent md:p-0 md:shadow-none" role="group" aria-label={`Step ${step + 1} of ${steps.length}`}>
          <div className="min-h-36 md:min-h-60 md:content-end" key={step}>
            <h1 ref={title} tabIndex={-1} className="text-[clamp(1.75rem,4.6vw,4rem)] leading-[1.04] outline-none">{words.map((w, i) => <span key={i}><span className="inline-block animate-enter" style={{ animationDelay: `${i * 45}ms`, animationFillMode: "backwards" }}>{w}</span> </span>)}</h1>
            <p className="mt-3 max-w-[34rem] animate-enter text-soft md:mt-5 md:text-xl md:text-ink" style={{ animationDelay: `${words.length * 45}ms`, animationFillMode: "backwards" }}>{text}</p>
          </div>
          <div aria-hidden className="my-5 flex gap-2 md:my-8">{steps.map((_, i) => <span key={i} className="h-2 w-8 overflow-hidden rounded-full bg-edge/35"><span className={cn("block h-full origin-left rounded-full bg-brand transition-transform duration-300", i > step && "scale-x-0")} /></span>)}</div>
          <p className="sr-only" aria-live="polite">Step {step + 1} of {steps.length}</p>
          <div className="flex flex-wrap gap-2.5">
            {step > 0 && <Button variant="secondary" size="lg" className="max-sm:px-5" onClick={() => move(-1)}>Back</Button>}
            {step < last ? <Button size="lg" className="min-w-36 max-sm:flex-1" onClick={() => move(1)}>Next</Button>
              : <><Button size="lg" className="max-sm:flex-1" onClick={() => leave("done", home)}>{kind === "customer" ? "Open my tickets" : kind === "staff" ? "Open my counter" : kind === "analyst" ? "Open reports" : "Open my dashboard"}</Button><Button size="lg" variant="secondary" className="max-sm:w-full" onClick={() => leave("done", tour)}>Show me around</Button></>}
          </div>
        </div>
      </div>
    </div>
  )
}
