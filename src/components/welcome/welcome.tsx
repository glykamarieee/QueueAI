"use client"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Duck, Wordmark, type Pose } from "@/components/brand"
import { Button, cn } from "@/components/ui"
import type { GuideKind } from "@/lib/roles"
import { createClient } from "@/lib/supabase/client"
import { STEPS } from "./steps"

const DUCKS: Pose[] = ["ticket", "waiting", "turn", "done"]
/** The line above the words: one place is filled for each step. */
const DuckLine = ({ at }: { at: number }) => <span className="flex items-center gap-2.5 rounded-full bg-surface px-4 py-2.5 shadow-lift">{[0, 1, 2, 3].map((i) => <i key={i} className={cn("rounded-full transition-all duration-500 ease-spring", i === at ? "size-5 bg-signal" : i < at ? "size-3 bg-brand" : "size-3 bg-line")} />)}</span>
/** Four short moments. Skip, Back and Next always answer at once; Puddle catches up by itself. */
export function Welcome({ userId, name, kind, home, tour }: { userId: string; name: string | null; kind: GuideKind; home: string; tour: string }) {
  const router = useRouter(), steps = STEPS[kind], last = steps.length - 1
  const [step, setStep] = useState(0)
  const title = useRef<HTMLHeadingElement>(null), from = useRef<{ x: number; y: number } | null>(null), moved = useRef(false)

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
  useEffect(() => { if (moved.current) title.current?.focus({ preventScroll: true }) }, [step])

  const [heading, text] = steps[step], words = (step === last && name ? `${heading}, ${name}` : heading).split(" ")
  return (
    <div className="h-full touch-pan-y" onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => { const f = from.current; from.current = null; if (!f || e.pointerType === "mouse") return; const dx = e.clientX - f.x; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - f.y) * 1.5) move(dx < 0 ? 1 : -1) }}>
      <div aria-hidden className="absolute inset-x-0 top-20 h-[calc(100%-26rem)] min-h-40 md:inset-y-0 md:left-auto md:right-[3%] md:h-full md:w-[46%]">
        <div className="absolute inset-0 m-auto aspect-square max-h-full max-w-full rounded-full bg-[radial-gradient(closest-side,var(--color-surface),transparent)] opacity-80" />
        {DUCKS.map((p, i) => <div key={p} className={cn("absolute inset-0 origin-bottom transition-[opacity,transform] duration-500 ease-spring", i < step ? "-translate-x-16 -rotate-6 opacity-0" : i > step ? "translate-x-16 rotate-6 opacity-0" : "")}><Duck pose={p} soon className="absolute inset-0 m-auto max-h-full w-auto max-w-full animate-bob object-contain md:max-w-[36rem]" /></div>)}
        <div className="absolute inset-x-0 bottom-0 flex justify-center md:bottom-[14%]"><DuckLine at={step} /></div>
      </div>

      <div className="absolute inset-x-0 top-0 flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-10 sm:pt-7">
        <Wordmark className="h-11" />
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
            {step < last ? <Button size="lg" className="max-sm:flex-1 sm:min-w-36" onClick={() => move(1)}>Next</Button>
              : <><Button size="lg" className="whitespace-nowrap max-sm:flex-1 max-sm:px-4" onClick={() => leave("done", home)}>{kind === "customer" ? "Open my tickets" : kind === "staff" ? "Open my counter" : kind === "analyst" ? "Open reports" : "Open my dashboard"}</Button><Button size="lg" variant="secondary" className="max-sm:w-full" onClick={() => leave("done", tour)}>Show me around</Button></>}
          </div>
        </div>
      </div>
    </div>
  )
}
