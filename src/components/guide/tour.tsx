"use client"
import { usePathname, useRouter } from "next/navigation"
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react"
import { Confetti } from "@/components/confetti"
import { Button } from "@/components/ui"
import type { GuideKind } from "@/lib/roles"
import { createClient } from "@/lib/supabase/client"
import { Practice } from "./practice"
import { GUIDES, type Step } from "./script"

type Box = { x: number; y: number; w: number; h: number }
const PAD = 8, GAP = 16, EDGE = 12, WAIT = 4000
/** The first marked element that can really be seen. */
function locate(names: string[]) {
  for (const n of names) for (const el of document.querySelectorAll<HTMLElement>(`[data-guide="${n}"]`)) { const r = el.getBoundingClientRect(); if (r.width && r.height && getComputedStyle(el).visibility !== "hidden") return el }
  return null
}
const same = (a: Box | null, b: Box | null) => a === b || (!!a && !!b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1)

/** Walks through the real screens. While it is open only its own card works, plus the one control a step asks the person to press. */
export default function Tour({ kind, base, pages, userId, close }: { kind: GuideKind | "guest"; base: string; /** Parts of the workspace this person may use. Empty outside a workspace. */ pages: string[]; userId: string | null; close: () => void }) {
  const { steps: all, end } = GUIDES[kind], router = useRouter(), path = usePathname()
  // Steps this person or screen does not have are left out first, so "Step 2 of 5" is right from the start.
  const [steps] = useState<Step[]>(() => all.filter((s) => !(s.find?.includes("scan") && innerWidth >= 768) && !(base && s.page && !pages.includes(s.page.slice(1))) && !(s.find?.includes("invite") && !pages.includes("invite"))))
  const [at, setAt] = useState(0), [box, setBox] = useState<Box | null>(null), [ready, setReady] = useState(false), [place, setPlace] = useState({ x: 0, y: 0 })
  const card = useRef<HTMLDivElement>(null), target = useRef<HTMLElement | null>(null), way = useRef(1), before = useRef<Element | null>(null), title = useRef<HTMLHeadingElement>(null)
  const over = at >= steps.length, step = over ? null : steps[at], page = step?.page && base + step.page

  const go = useCallback((by: number) => { way.current = by; setReady(false); setAt((i) => Math.max(0, i + by)) }, [])
  const save = useCallback((how: "done" | "skipped") => { if (userId) void createClient().from("profiles").update({ guide: how }).eq("id", userId).then(() => {}, () => {}) }, [userId])
  const leave = useCallback(() => {
    close()
    // Back to where the person was, or to the page's heading. A page that is still appearing gets a moment; earlier pages stay in the document, hidden.
    const shown = (e: Element | null | undefined): e is HTMLElement => e instanceof HTMLElement && e !== document.body && e.getClientRects().length > 0, was = before.current
    const back = (tries: number) => {
      const el = shown(was) ? was : [...document.querySelectorAll("main h1")].find(shown)
      if (!el) { if (tries) setTimeout(() => back(tries - 1), 100); return }
      if (document.activeElement && document.activeElement !== document.body && !card.current?.contains(document.activeElement)) return
      if (el.tabIndex < 0) el.tabIndex = -1
      el.focus({ preventScroll: true })
    }
    back(20)
  }, [close])
  const skip = useCallback(() => { save("skipped"); leave() }, [save, leave])
  useEffect(() => { before.current = document.activeElement }, [])
  useEffect(() => { if (over) save("done") }, [over, save])

  // Finds the item of this step, opening its page first. An item that never shows up is passed over.
  useEffect(() => {
    target.current = null
    if (!step?.find) { setBox(null); setReady(true); return } // eslint-disable-line react-hooks/set-state-in-effect -- follows the page, which React does not own
    if (page && path !== page) { router.push(page); const late = setTimeout(() => go(way.current), WAIT * 2); return () => clearTimeout(late) }
    const since = performance.now()
    let el: HTMLElement | null = null
    const look = () => {
      if (!el?.isConnected || !el.getBoundingClientRect().width) {
        el = locate(step.find!)
        if (el) { const r = el.getBoundingClientRect(); if (r.top < 90 || r.bottom > innerHeight - 90) if (!el.closest("header, nav[aria-label=Workspace], nav[aria-label='Quick links']")) el.scrollIntoView({ block: innerWidth < 640 ? "start" : "center", behavior: "instant" }) }
      }
      target.current = el
      if (!el) { if (performance.now() - since > WAIT) { clearInterval(timer); if (at === 0) way.current = 1; go(way.current) } return }
      const r = el.getBoundingClientRect(), top = Math.max(EDGE / 2, r.top - PAD), b = { x: Math.max(EDGE / 2, r.left - PAD), y: top, w: 0, h: 0 }
      b.w = Math.min(innerWidth - EDGE / 2, r.right + PAD) - b.x; b.h = Math.min(innerHeight - EDGE / 2, r.bottom + PAD) - b.y
      b.x = Math.round(b.x); b.y = Math.round(b.y); b.w = Math.round(b.w); b.h = Math.round(b.h) // whole pixels, so no light shows between the sheets
      setBox((o) => (same(o, b) ? o : b)); setReady(true)
    }
    const timer = setInterval(look, 120)
    look()
    addEventListener("scroll", look, { passive: true, capture: true }); addEventListener("resize", look)
    return () => { clearInterval(timer); removeEventListener("scroll", look, { capture: true }); removeEventListener("resize", look) }
  }, [at, step, page, path, router, go])

  // The card sits beside the item, or docked at the bottom on phones. It never covers the item when there is room.
  useLayoutEffect(() => {
    const el = card.current
    if (!el) return
    const put = () => {
      const w = el.offsetWidth, h = el.offsetHeight, W = innerWidth, H = innerHeight, phone = W < 640
      const mid = { x: (W - w) / 2, y: phone ? H - h - EDGE : (H - h) / 2 }
      if (!box) return setPlace(mid)
      const below = box.y + box.h + GAP, above = box.y - h - GAP, clampX = Math.min(W - w - EDGE, Math.max(EDGE, box.x + box.w / 2 - w / 2)), clampY = Math.min(H - h - EDGE, Math.max(EDGE, box.y + box.h / 2 - h / 2))
      if (phone) return setPlace({ x: mid.x, y: mid.y >= below - GAP / 2 ? mid.y : above >= EDGE ? above : mid.y })
      setPlace(below + h < H - EDGE ? { x: clampX, y: below } : above > EDGE ? { x: clampX, y: above } : box.x + box.w + GAP + w < W ? { x: box.x + box.w + GAP, y: clampY } : box.x - w - GAP > 0 ? { x: box.x - w - GAP, y: clampY } : { x: W - w - EDGE, y: H - h - EDGE })
    }
    put()
    const watch = new ResizeObserver(put); watch.observe(el); addEventListener("resize", put)
    return () => { watch.disconnect(); removeEventListener("resize", put) }
  }, [box, at, ready])

  useEffect(() => { title.current?.focus({ preventScroll: true }) }, [at])
  // Everything outside the card is out of reach, so the guide cannot change real data.
  useEffect(() => {
    const inCard = (n: EventTarget | null) => n instanceof Node && !!card.current?.contains(n), onTarget = (n: EventTarget | null) => !!step?.tap && n instanceof Node && !!target.current?.contains(n)
    const guard = (e: Event) => {
      if (inCard(e.target)) return
      if (!onTarget(e.target)) { e.preventDefault(); e.stopImmediatePropagation(); return }
      if (e.type === "click") setTimeout(() => go(1), 0)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); if (over) leave(); else skip(); return }
      if (e.key !== "Tab") { if (!inCard(e.target) && !onTarget(e.target)) { e.preventDefault(); e.stopImmediatePropagation() } return }
      const list = [...(step?.tap && target.current ? [target.current] : []), ...card.current!.querySelectorAll<HTMLElement>("button:not(:disabled)")], i = list.indexOf(document.activeElement as HTMLElement)
      e.preventDefault(); list[i < 0 ? (e.shiftKey ? list.length - 1 : 0) : (i + (e.shiftKey ? -1 : 1) + list.length) % list.length]?.focus()
    }
    const types = ["click", "pointerdown", "mousedown", "submit", "change"]
    types.forEach((t) => document.addEventListener(t, guard, true)); document.addEventListener("keydown", key, true)
    return () => { types.forEach((t) => document.removeEventListener(t, guard, true)); document.removeEventListener("keydown", key, true) }
  }, [step, over, go, skip, leave])

  const b = box ?? { x: typeof innerWidth === "undefined" ? 0 : innerWidth / 2, y: typeof innerHeight === "undefined" ? 0 : innerHeight / 2, w: 0, h: 0 }
  const shift = (x: number, y: number): CSSProperties => ({ transform: `translate3d(${x}px, ${y}px, 0)` })
  return <div className="guide no-print" data-lit={box ? "" : undefined}>
    <div aria-hidden className="guide-dark">
      <i style={{ ...shift(0, b.y), inset: "-100vh 0 auto", height: "100vh" }} /><i style={{ ...shift(0, b.y + b.h), inset: "0 0 auto", height: "100vh" }} />
      <i style={{ ...shift(b.x, 0), inset: "0 auto auto -100vw", width: "100vw", height: "100vh" }} /><i style={{ ...shift(b.x + b.w, 0), inset: "0 auto auto 0", width: "100vw", height: "100vh" }} />
      {[[b.x, b.y, 0], [b.x + b.w, b.y, 90], [b.x + b.w, b.y + b.h, 180], [b.x, b.y + b.h, 270]].map(([x, y, turn], i) => <b key={i} style={{ transform: `translate3d(${x}px, ${y}px, 0) rotate(${turn}deg)` }} />)}
    </div>
    <div aria-hidden className="guide-ring">{[[b.x, b.y, 0], [b.x + b.w, b.y, 90], [b.x + b.w, b.y + b.h, 180], [b.x, b.y + b.h, 270]].map(([x, y, turn], i) => <b key={i} style={{ transform: `translate3d(${x}px, ${y}px, 0) rotate(${turn}deg)` }} />)}</div>
    {over && <Confetti />}
    <div ref={card} role="dialog" aria-labelledby="guide-title" aria-describedby="guide-text" className="guide-card rounded-panel bg-surface p-5 text-ink shadow-float" style={shift(place.x, place.y)}>
      {over ? <><p className="text-sm font-semibold text-soft">Guide finished</p>
        <h2 id="guide-title" ref={title} tabIndex={-1} className="mt-1 animate-call text-3xl outline-none">You are ready</h2><p id="guide-text" className="mt-2 text-soft">{end.text} {userId ? "You can replay this guide from the menu at any time." : "Press Show me around to see this again."}</p>
        <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => { leave(); router.push(base + end.page) }}>{end.label}</Button><Button variant="secondary" onClick={leave}>Close</Button></div></>
        : <><div className="flex items-center justify-between gap-3"><p className="text-sm font-semibold text-soft">Step {at + 1} of {steps.length}</p><Button size="sm" variant="quiet" className="-mr-3 min-h-11" onClick={skip}>Skip guide</Button></div>
          <div key={at} className="animate-enter"><h2 id="guide-title" ref={title} tabIndex={-1} className="text-2xl outline-none">{step!.title}</h2><p id="guide-text" className="mt-1.5 text-soft">{step!.text}</p>{step!.practice && <Practice kind={step!.practice} />}</div>
          <div className="mt-4 flex items-center gap-2"><Button variant="secondary" disabled={at === 0} onClick={() => go(-1)}>Back</Button><Button className="flex-1" onClick={() => go(1)}>{at === steps.length - 1 ? "Finish" : "Next"}</Button></div>
          <p role="status" className="sr-only">{ready ? "" : "Opening the next part"}</p></>}
    </div>
  </div>
}
