"use client"
import { ChevronDown } from "lucide-react"
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react"

/** Opens under its button. Closes on Escape, on a click elsewhere and after choosing. */
export function Menu({ label, children, name, guide, onOpen }: { guide?: string; label: ReactNode; name?: string; children: ReactNode; onOpen?: () => void }) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => () => setOpen(false), [])
  useEffect(() => {
    if (!open) return
    const away = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false) }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { setOpen(false); root.current?.querySelector("button")?.focus() } }
    document.addEventListener("pointerdown", away); document.addEventListener("keydown", key)
    return () => { document.removeEventListener("pointerdown", away); document.removeEventListener("keydown", key) }
  }, [open])
  return (
    <div ref={root} data-guide={guide} className="relative">
      <button aria-expanded={open} aria-label={name} onClick={() => { if (!open) onOpen?.(); setOpen(!open) }} className="flex min-h-11 items-center gap-1.5 rounded-full px-3.5 font-semibold hover:bg-sunken">
        {label}{!name && <ChevronDown aria-hidden className={`size-4 transition-transform ${open ? "rotate-180" : ""}`} />}
      </button>
      {open && <div onClick={(e) => { if ((e.target as HTMLElement).closest("a")) setOpen(false) }}
        className="absolute right-0 top-full z-40 mt-1 w-72 max-w-[calc(100vw-2rem)] origin-top-right animate-enter rounded-[20px] border border-line/70 bg-surface p-2 shadow-float">{children}</div>}
    </div>
  )
}
