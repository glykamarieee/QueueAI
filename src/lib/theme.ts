export type Theme = "system" | "light" | "dark"
/** Runs in the page head before anything is drawn, so the wrong theme never flashes. */
export const THEME_SCRIPT = `(function(){var t;try{t=localStorage.getItem("theme")}catch(e){}document.documentElement.dataset.theme=t==="dark"||(t!=="light"&&matchMedia("(prefers-color-scheme: dark)").matches)?"dark":"light"})()`
export const BAR = { light: "#8fbcff", dark: "#0a1224" }

const listeners = new Set<() => void>()
export const readTheme = (): Theme => { try { const t = localStorage.getItem("theme"); return t === "light" || t === "dark" ? t : "system" } catch { return "system" } }
export const isDark = () => document.documentElement.dataset.theme === "dark"
export const watchTheme = (f: () => void) => { listeners.add(f); return () => { listeners.delete(f) } }

/** Applies the saved choice, or the device setting, to the page and the browser bar. */
export function applyTheme() {
  const t = readTheme(), dark = t === "dark" || (t === "system" && matchMedia("(prefers-color-scheme: dark)").matches)
  document.documentElement.dataset.theme = dark ? "dark" : "light"
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.setAttribute("content", dark ? BAR.dark : BAR.light); m.removeAttribute("media") })
  listeners.forEach((f) => f())
}
/** The new theme grows out of the pressed button where the browser can do that. */
export function chooseTheme(t: Theme, from?: Element) {
  const save = () => { try { if (t === "system") localStorage.removeItem("theme"); else localStorage.setItem("theme", t) } catch { /* private mode: lasts until the page closes */ } applyTheme() }
  if (!from || !document.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return save()
  const r = from.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y))
  document.startViewTransition(save).ready.then(() => {
    document.documentElement.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 420, easing: "cubic-bezier(0.4, 0, 0.2, 1)", pseudoElement: "::view-transition-new(root)" })
  }).catch(() => {})
}
