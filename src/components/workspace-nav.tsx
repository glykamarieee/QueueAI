"use client"
import { ArrowUpRight, Bot, CalendarRange, ChartColumn, Ellipsis, Gauge, History, LayoutGrid, Settings2, ShieldCheck, Store, Users, type LucideIcon } from "lucide-react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { Modal } from "./client"
import { cn } from "./ui"

const ICONS: Record<string, LucideIcon> = { dashboard: LayoutGrid, counter: Gauge, reports: ChartColumn, planning: CalendarRange, settings: Store, knowledge: Bot, priority: ShieldCheck, team: Users, activity: History, organization: Settings2 }
const SHORT: Record<string, string> = { settings: "Services", priority: "Priority", activity: "Activity" }
const ON_BAR = 4

/** A side menu on computers and a row of tabs on tablets. On phones the first four float at the bottom, within reach of a thumb, and the rest open from "More". */
export function WorkspaceNav({ items }: { items: { href: string; label: string; key: string }[] }) {
  const path = usePathname(), [more, setMore] = useState(false)
  const bar = items.length > 2, extra = items.slice(ON_BAR), onExtra = extra.some((i) => i.href === path)
  return <nav aria-label="Workspace" className={cn("no-print z-30 mb-8", bar && "lg:sticky lg:top-28 lg:mb-0 lg:self-start", bar && "max-md:fixed max-md:inset-x-3 max-md:bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-md:mb-0 max-md:flex max-md:justify-center max-md:gap-2")}>
    <ul className={cn("flex w-fit max-w-full gap-1 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none]", bar ? "on-dark-phone border border-line/60 bg-surface shadow-lift max-md:border-0 max-md:bg-[#062b3a] max-md:text-white max-md:shadow-float lg:w-full lg:flex-col lg:gap-0.5 lg:rounded-panel lg:p-2.5" : "border border-line/60 bg-surface shadow-lift")}>
      {items.map((i, n) => { const on = path === i.href, Icon = ICONS[i.key] ?? LayoutGrid; return <li key={i.href} className={cn(bar && n >= ON_BAR && "max-md:hidden")}>
        <Link href={i.href} data-guide={`nav-${i.key}`} aria-current={on ? "page" : undefined} className={cn("flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full px-3.5 font-semibold md:px-2.5 md:text-[0.95rem] transition-colors", bar && "lg:min-h-11 lg:gap-3 lg:rounded-control lg:px-3.5 lg:text-base", bar && "max-md:min-h-13 max-md:min-w-16 max-md:flex-col max-md:justify-center max-md:gap-0.5 max-md:px-2 max-md:text-xs", on ? cn("bg-brand text-white", bar && "max-md:bg-white max-md:text-[#062b3a]") : cn("text-soft hover:bg-sunken hover:text-ink", bar && "max-md:text-white/80 max-md:hover:bg-white/10 max-md:hover:text-white"))}>
          <Icon aria-hidden className={cn("size-5 shrink-0", bar ? "md:max-lg:hidden" : "")} /><span className={cn(bar && SHORT[i.key] && "max-md:hidden")}>{i.label}</span>{bar && SHORT[i.key] && <span aria-hidden className="md:hidden">{SHORT[i.key]}</span>}</Link></li> })}
    </ul>
    {bar && extra.length > 0 && <button type="button" aria-label="More pages" onClick={() => setMore(true)} className={cn("grid size-16 shrink-0 place-items-center rounded-full bg-brand text-white shadow-float transition-transform active:scale-95 md:hidden", onExtra && "ring-3 ring-signal")}><Ellipsis aria-hidden /></button>}
    <Modal open={more} onClose={() => setMore(false)} title="All pages"><ul className="grid grid-cols-2 gap-2">{items.map((i) => { const Icon = ICONS[i.key] ?? LayoutGrid; return <li key={i.href}><Link href={i.href} onClick={() => setMore(false)} aria-current={path === i.href ? "page" : undefined} className="flex h-full min-h-24 flex-col justify-between rounded-[18px] bg-sunken p-4 font-semibold aria-[current=page]:bg-brand-tint aria-[current=page]:text-brand-ink"><span className="flex justify-between"><Icon aria-hidden className="size-6" /><ArrowUpRight aria-hidden className="size-4 opacity-50" /></span>{i.label}</Link></li> })}</ul></Modal>
  </nav>
}
