"use client"
import { Bell, MapPin, ScanLine, Ticket, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { Modal } from "./client"
import { placePath, Scanner } from "./scan"
import { cn } from "./ui"

const ITEMS = [["/customer", "Tickets", Ticket], ["/explore", "Places", MapPin], ["/alerts", "Alerts", Bell], ["/account", "Account", UserRound]] as const
const HIDDEN = /^\/($|o\/|welcome|login|signup|forgot|reset|onboarding|invite|start)/

/** Customers' tab bar on phones. The bar dips around a round button that opens the camera to scan a place's QR code. */
export function PhoneBar() {
  const path = usePathname(), router = useRouter(), [scan, setScan] = useState(false)
  if (HIDDEN.test(path)) return null
  const tab = ([href, label, Icon]: (typeof ITEMS)[number]) => { const on = path === href; return <li key={href} className="flex-1"><Link href={href} aria-current={on ? "page" : undefined} className={cn("flex min-h-15 flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors", on ? "text-brand-ink" : "text-soft")}><Icon aria-hidden className={cn("size-6 transition-transform duration-300 ease-spring", on && "-translate-y-0.5 scale-110")} />{label}</Link></li> }
  return <nav aria-label="Quick links" className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 mx-auto max-w-md [filter:drop-shadow(0_10px_22px_rgb(4_50_68/0.28))] md:hidden">
    <ul className="tab-curve flex rounded-[26px] bg-surface px-1.5">{ITEMS.slice(0, 2).map(tab)}<li aria-hidden className="w-20 shrink-0" />{ITEMS.slice(2).map(tab)}</ul>
    <button type="button" data-guide="scan" aria-label="Scan a place's QR code" onClick={() => setScan(true)} className="absolute -top-7 left-1/2 grid size-16 -translate-x-1/2 place-items-center rounded-full bg-brand text-white transition-transform active:scale-95"><ScanLine aria-hidden /></button>
    <Modal open={scan} onClose={() => setScan(false)} title="Scan to join">{scan && <Scanner read={placePath} found={(to) => { setScan(false); router.push(to) }} ask="Hold the place's QR code in front of the camera." wrong="That is not a Ducq code. Look for the code on the poster or screen." instead="Pick the place from the list instead." />}</Modal>
  </nav>
}
