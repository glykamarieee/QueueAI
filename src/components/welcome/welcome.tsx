"use client"
import { useRouter } from "next/navigation"
import { useEffect, useRef, useState } from "react"
import { Duck, Wordmark } from "@/components/brand"
import { Button, cn } from "@/components/ui"
import type { GuideKind } from "@/lib/roles"
import { createClient } from "@/lib/supabase/client"
import { STEPS } from "./steps"

/** One long street. Each step slides it to the next scene, and the ground runs on past both ends. */
function Street({ scenes, at }: { scenes: "customer" | "team"; at: number }) {
  return <div aria-hidden className="relative min-h-0 flex-1 overflow-hidden border-b-3 border-[#062b3a] [container-type:size] dark-line">
    <div className="absolute bottom-0 left-1/2 h-[min(100cqh,84.6cqw)] transition-transform duration-700 ease-settle sm:h-[min(100cqh,30rem)]" style={{ aspectRatio: "1560 / 312", transform: `translateX(${-(at + 0.5) * 25}%)` }}>
      {["", "-dark"].map((d) => /* eslint-disable-next-line @next/next/no-img-element -- drawings need no resizing */
        <img key={d} src={`/street/${scenes}${d}.svg`} alt="" width={1560} height={330} className={cn("absolute left-0 top-0 h-[105.77%] w-full max-w-none", d ? "only-dark" : "only-light")} />)}
    </div></div>
}
/** Four short moments. Skip, Back and Next always answer at once; the street catches up by itself. */
export function Welcome({ userId, name, kind, home, tour }: { /** Null before signing in, when the app opens for the first time. */ userId: string | null; name: string | null; kind: GuideKind; home: string; tour: string }) {
  const router = useRouter(), steps = STEPS[kind], last = steps.length - 1
  const [step, setStep] = useState(0)
  const title = useRef<HTMLHeadingElement>(null), from = useRef<{ x: number; y: number } | null>(null), moved = useRef(false)

  const move = (by: number) => setStep((s) => { const to = Math.min(last, Math.max(0, s + by)); if (to !== s) moved.current = true; return to })
  function leave(how: "done" | "skipped", to: string) {
    if (!userId) { document.cookie = "intro=1; path=/; max-age=31536000; SameSite=Lax"; router.replace(to); return }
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
    <div className="flex h-full flex-col touch-pan-y" onPointerDown={(e) => { from.current = { x: e.clientX, y: e.clientY } }}
      onPointerUp={(e) => { const f = from.current; from.current = null; if (!f || e.pointerType === "mouse") return; const dx = e.clientX - f.x; if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(e.clientY - f.y) * 1.5) move(dx < 0 ? 1 : -1) }}>
      <div aria-hidden className="opening on-dark pointer-events-none fixed inset-0 z-10 grid place-content-center justify-items-center bg-brand"><Duck pose="hello" soon className="w-44" /><Wordmark white className="mt-4 h-16" /></div>
      <div className="flex items-center justify-between px-5 pt-[max(1rem,env(safe-area-inset-top))] sm:px-10 sm:pt-7">
        <Wordmark className="h-11" />
        <Button variant="secondary" onClick={() => leave("skipped", home)}>Skip</Button>
      </div>
      <div className="mx-auto w-full max-w-4xl px-5 pb-5 pt-[clamp(1rem,5dvh,4rem)] text-center" key={step}>
        <h1 ref={title} tabIndex={-1} className="text-[clamp(2.1rem,min(5.2vw,8dvh),4.25rem)] leading-[1.04] tracking-[-0.045em] outline-none">{words.map((w, i) => <span key={i}><span className="inline-block animate-enter" style={{ animationDelay: `${i * 45}ms`, animationFillMode: "backwards" }}>{w}</span> </span>)}</h1>
        <p className="mx-auto mt-3 max-w-[34rem] animate-enter text-soft sm:mt-5 sm:text-xl" style={{ animationDelay: `${words.length * 45}ms`, animationFillMode: "backwards" }}>{text}</p>
      </div>
      <Street scenes={kind === "customer" ? "customer" : "team"} at={step} />
      <div role="group" aria-label={`Step ${step + 1} of ${steps.length}`} className="bg-surface px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 sm:pb-8">
        <div aria-hidden className="mb-4 flex justify-center gap-2 sm:mb-5">{steps.map((_, i) => <span key={i} className={cn("h-2 rounded-full transition-[width,background-color] duration-500 ease-settle", i === step ? "w-8 bg-brand" : "w-2 bg-edge/40")} />)}</div>
        <p className="sr-only" aria-live="polite">Step {step + 1} of {steps.length}</p>
        <div className="mx-auto flex max-w-md flex-wrap justify-center gap-2.5">
          {step > 0 && step < last && <Button variant="secondary" size="lg" className="max-sm:px-5 sm:min-w-32" onClick={() => move(-1)}>Back</Button>}
          {step < last ? <Button size="lg" className="flex-1" onClick={() => move(1)}>Next</Button>
            : <><Button size="lg" variant="secondary" className="flex-1 whitespace-nowrap max-sm:px-4" onClick={() => leave("done", tour)}>Show me around</Button><Button size="lg" className="flex-1 whitespace-nowrap max-sm:px-4" onClick={() => leave("done", home)}>{!userId ? "Get started" : kind === "customer" ? "Open my tickets" : kind === "staff" ? "Open my counter" : kind === "analyst" ? "Open reports" : "Open my dashboard"}</Button></>}
        </div>
        {step === last && <button type="button" onClick={() => move(-1)} className="mx-auto mt-1 flex min-h-11 items-center px-4 font-semibold text-brand-ink">Back</button>}
      </div>
    </div>
  )
}
