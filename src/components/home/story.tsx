"use client"
import { useEffect, useRef, type ReactNode } from "react"
import { isDark, watchTheme } from "@/lib/theme"

/** Ties the 3D scene to the scroll position. The 3D code loads after the page is readable. Without WebGL, or with
 *  reduced motion, the still pictures inside the parts stay and nothing moves. */
export function Story({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const el = root.current!, parts = [...el.querySelectorAll<HTMLElement>("[data-part]")], calm = matchMedia("(prefers-reduced-motion: reduce)")
    let stop = () => {}, ended = false
    async function start() {
      const [{ createStage }, { hasWebGL }, { poseAt }] = await Promise.all([import("@/three/stage"), import("@/three/kit"), import("./script"), document.fonts.ready])
      if (ended || calm.matches || !hasWebGL()) return
      const stage = createStage(canvas.current!, { dark: isDark() })
      let wanted = false
      const draw = (jump = false) => {
        wanted = false
        const mid = innerHeight * 0.55
        let at = 0
        parts.forEach((p, i) => { const r = p.getBoundingClientRect(), u = (mid - r.top) / r.height; if (u >= 0) at = i + Math.min(u, 0.999); p.style.setProperty("--u", String(Math.min(1, Math.max(0, (innerHeight - r.top) / (r.height + innerHeight * 0.2))))) })
        // The first part starts at rest, whatever the height of the screen.
        const first = parts[0].getBoundingClientRect(); if (at < 1) at = Math.max(0, -first.top / first.height)
        stage.set(poseAt(at, innerWidth < 768), jump)
      }
      const scroll = () => { if (!wanted) { wanted = true; requestAnimationFrame(() => draw()) } }
      const size = () => { stage.size(); draw(true) }
      const move = (e: PointerEvent) => { if (e.pointerType === "mouse") stage.point((e.clientX / innerWidth) * 2 - 1, (e.clientY / innerHeight) * 2 - 1) }
      stage.size(); draw(true)
      requestAnimationFrame(() => { el.dataset.live = "" })
      const unwatch = watchTheme(() => stage.theme(isDark()))
      addEventListener("scroll", scroll, { passive: true }); addEventListener("resize", size); addEventListener("pointermove", move, { passive: true })
      stop = () => { delete el.dataset.live; unwatch(); removeEventListener("scroll", scroll); removeEventListener("resize", size); removeEventListener("pointermove", move); stage.dispose() }
    }
    const later = setTimeout(() => void start(), 200)
    const quiet = () => { if (calm.matches) stop() }
    calm.addEventListener("change", quiet)
    return () => { ended = true; calm.removeEventListener("change", quiet); clearTimeout(later); stop() }
  }, [])
  return <div ref={root} className="group/story relative isolate overflow-x-clip">
    <div aria-hidden className="pointer-events-none sticky top-0 z-0 -mb-[100lvh] h-[100lvh] opacity-0 transition-opacity duration-500 group-data-live/story:opacity-100"><canvas ref={canvas} className="size-full" /></div>
    {children}
  </div>
}
/** Shown until the 3D scene is ready, and instead of it where 3D or motion is off. */
export const Still = ({ name, className, first }: { name: string; className?: string; first?: boolean }) =>
  // eslint-disable-next-line @next/next/no-img-element -- already small, and it must not shift or blur in
  <img src={`/stills/${name}.webp`} alt="" width={900} height={900} loading={first ? "eager" : "lazy"} fetchPriority={first ? "high" : "auto"} className={`pointer-events-none select-none transition-opacity duration-500 group-data-live/story:opacity-0 ${className ?? ""}`} />
