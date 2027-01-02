"use client"
import { MapPin, ScanLine, Ticket, UserRound } from "lucide-react"
import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { useState } from "react"
import { Modal } from "./client"
import { placePath, Scanner } from "./scan"
import { cn } from "./ui"

const ITEMS = [["/customer", "Tickets", Ticket], ["/explore", "Places", MapPin], ["/account", "Account", UserRound]] as const
const HIDDEN = /^\/($|o\/|welcome|login|signup|forgot|reset|onboarding|invite|start)/

/** Customers' tab bar on phones. The round button opens the camera to scan a place's QR code. */
export function PhoneBar() {
  const path = usePathname(), router = useRouter(), [scan, setScan] = useState(false)
  if (HIDDEN.test(path)) return null
  return <nav aria-label="Quick links" className="no-print fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center gap-2 md:hidden">
    <ul className="on-dark flex gap-1 rounded-full bg-[#0e1b33] p-1.5 text-white shadow-float">{ITEMS.map(([href, label, Icon]) => { const on = path === href; return <li key={href}><Link href={href} aria-current={on ? "page" : undefined} className={cn("flex min-h-13 min-w-18 flex-col items-center justify-center gap-0.5 rounded-full px-2 text-xs font-semibold transition-colors", on ? "bg-white text-[#0e1b33]" : "text-white/80 hover:bg-white/10")}><Icon aria-hidden className="size-5" />{label}</Link></li> })}</ul>
    <button type="button" data-guide="scan" aria-label="Scan a place's QR code" onClick={() => setScan(true)} className="grid size-16 shrink-0 place-items-center rounded-full bg-brand text-white shadow-float transition-transform active:scale-95"><ScanLine aria-hidden /></button>
    <Modal open={scan} onClose={() => setScan(false)} title="Scan to join">{scan && <Scanner read={placePath} found={(to) => { setScan(false); router.push(to) }} ask="Hold the place's QR code in front of the camera." wrong="That is not a QueueAI code. Look for the code on the poster or screen." instead="Pick the place from the list instead." />}</Modal>
  </nav>
}
