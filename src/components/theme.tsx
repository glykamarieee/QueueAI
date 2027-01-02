"use client"
import { Monitor, Moon, Sun } from "lucide-react"
import { useEffect, useSyncExternalStore } from "react"
import { applyTheme, chooseTheme, isDark, readTheme, watchTheme, type Theme } from "@/lib/theme"
import { cn } from "./ui"

/** Follows the device while the choice is "System", and other open tabs. */
export function ThemeWatcher() {
  useEffect(() => {
    applyTheme()
    const m = matchMedia("(prefers-color-scheme: dark)"), other = (e: StorageEvent) => { if (e.key === "theme") applyTheme() }
    m.addEventListener("change", applyTheme); addEventListener("storage", other)
    return () => { m.removeEventListener("change", applyTheme); removeEventListener("storage", other) }
  }, [])
  return null
}
export function ThemeButton({ className }: { className?: string }) {
  const dark = useSyncExternalStore(watchTheme, isDark, () => false)
  return <button type="button" aria-label={dark ? "Use light mode" : "Use dark mode"} onClick={(e) => chooseTheme(dark ? "light" : "dark", e.currentTarget)} className={cn("relative grid size-11 shrink-0 place-items-center overflow-hidden rounded-full hover:bg-sunken", className)}>
    <Sun aria-hidden className={cn("col-start-1 row-start-1 size-5 transition duration-300", dark && "translate-y-8 rotate-90 opacity-0")} /><Moon aria-hidden className={cn("col-start-1 row-start-1 size-5 transition duration-300", !dark && "-translate-y-8 -rotate-90 opacity-0")} /></button>
}
const CHOICES: [Theme, string, typeof Sun][] = [["system", "System", Monitor], ["light", "Light", Sun], ["dark", "Dark", Moon]]
export function ThemeSwitch() {
  const now = useSyncExternalStore(watchTheme, readTheme, () => "system" as Theme)
  return <fieldset className="grid grid-cols-3 gap-1 rounded-full bg-sunken p-1"><legend className="sr-only">Color theme</legend>{CHOICES.map(([value, label, Icon]) => (
    <label key={value} className="flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-full text-sm font-semibold text-soft transition-[background-color,color,box-shadow] duration-200 has-checked:bg-surface has-checked:text-ink has-checked:shadow-lift has-focus-visible:outline-3 has-focus-visible:outline-brand-ink">
      <input type="radio" name="theme" value={value} checked={now === value} onChange={(e) => chooseTheme(value, e.currentTarget.parentElement!)} className="sr-only" /><Icon aria-hidden className="size-4" />{label}</label>))}</fieldset>
}
