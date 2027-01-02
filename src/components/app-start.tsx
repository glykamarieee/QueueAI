"use client"
import { ChevronRight, MapPin, ScanLine, UserRound } from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, useSyncExternalStore } from "react"
import { parseTicket, readTicket } from "@/lib/open-ticket"
import { Duck, Wordmark } from "./brand"
import { Modal } from "./client"
import { placePath, Scanner } from "./scan"
import { ThemeButton } from "./theme"
import { ButtonLink } from "./ui"

const row = "flex min-h-20 w-full items-center gap-4 rounded-panel bg-surface px-5 py-4 text-left shadow-lift transition-transform active:scale-[0.985]"
const Words = ({ title, text }: { title: string; text: string }) => <span className="min-w-0 flex-1"><span className="block text-lg font-bold leading-tight">{title}</span><span className="block text-soft">{text}</span></span>
const listen = (f: () => void) => { addEventListener("storage", f); return () => removeEventListener("storage", f) }

/** Three ways in, and the way back to a ticket that is still open. */
export function AppStart() {
  const router = useRouter(), [scan, setScan] = useState(false), ticket = parseTicket(useSyncExternalStore(listen, readTicket, () => null))
  return <div className="mx-auto flex min-h-dvh max-w-md flex-col px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))]">
    <div className="flex items-center justify-between"><Wordmark className="h-11" /><ThemeButton /></div>
    <Duck pose="hello" soon className="mx-auto mt-auto w-[min(11rem,24dvh)]" />
    <h1 className="mt-3 text-center text-[clamp(2rem,9vw,2.75rem)] leading-[1.04] tracking-[-0.045em]">Where are you going today?</h1>
    <div className="mb-auto mt-6 grid gap-3">
      {ticket && <Link href={`/t/${ticket.token}`} className={`${row} !bg-signal text-on-signal [&_.text-soft]:text-on-signal`}><span className="text-2xl font-bold tabular-nums">{ticket.label}</span><Words title="Back to your ticket" text={ticket.place} /><ChevronRight aria-hidden className="shrink-0" /></Link>}
      <button type="button" data-guide="start-scan" onClick={() => setScan(true)} className={`${row} on-dark !bg-brand text-white [&_.text-soft]:text-white`}><ScanLine aria-hidden className="size-7 shrink-0" /><Words title="Scan a code" text="At the place, on its poster or screen" /><ChevronRight aria-hidden className="shrink-0" /></button>
      <Link href="/explore" data-guide="start-find" className={row}><MapPin aria-hidden className="size-7 shrink-0 text-brand-ink" /><Words title="Find a place" text="See how many people are waiting" /><ChevronRight aria-hidden className="shrink-0 text-soft" /></Link>
      <Link href="/login" data-guide="start-sign" className={row}><UserRound aria-hidden className="size-7 shrink-0 text-brand-ink" /><Words title="Sign in" text="Customers, staff and admins" /><ChevronRight aria-hidden className="shrink-0 text-soft" /></Link>
    </div>
    <div className="mt-6 flex flex-wrap justify-center gap-x-2"><ButtonLink variant="quiet" href="/hello?guide=1">Show me around</ButtonLink><ButtonLink variant="quiet" href="/signup">Create an account</ButtonLink></div>
    <Modal open={scan} onClose={() => setScan(false)} title="Scan to join">{scan && <Scanner read={placePath} found={(to) => { setScan(false); router.push(to) }} ask="Hold the place's QR code in front of the camera." wrong="That is not a Ducq code. Look for the code on the poster or screen." instead="Find the place by name instead." />}</Modal>
  </div>
}
/** The installed app never shows the website's front page. */
export function LeaveInApp() {
  useEffect(() => { if (matchMedia("(display-mode: standalone)").matches) location.replace("/app") }, [])
  return null
}
