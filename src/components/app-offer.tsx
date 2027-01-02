"use client"
import { Download, X } from "lucide-react"
import { useSyncExternalStore } from "react"
import { APP } from "@/lib/app"
import { buttonClass, Panel } from "./ui"

const KEY = "app-offer-closed", hear = new Set<() => void>()
/** Only Android phones that are in a browser: the installed app and other devices have no use for it. */
function wanted() {
  if (!/Android/i.test(navigator.userAgent) || matchMedia("(display-mode: standalone)").matches) return false
  try { return localStorage.getItem(KEY) !== "1" } catch { return true }
}
/** Offered once someone already has a ticket, so it never stands between them and the queue. */
export function AppOffer() {
  const show = useSyncExternalStore((f) => { hear.add(f); return () => hear.delete(f) }, wanted, () => false)
  if (!show) return null
  return <Panel className="relative"><h2 className="pr-10 text-lg">Get the app for next time</h2><p className="mt-1 text-soft">Your tickets and alerts in one place. {APP.size}, {APP.needs}.</p>
    <a href={APP.file} download className={`${buttonClass({ variant: "secondary" })} mt-3`}><Download aria-hidden className="size-4" />Download the app</a>
    <button type="button" aria-label="Close app offer" onClick={() => { try { localStorage.setItem(KEY, "1") } catch { /* comes back next time */ } hear.forEach((f) => f()) }} className="absolute right-3 top-3 grid size-11 place-items-center rounded-full text-soft hover:bg-sunken hover:text-ink"><X aria-hidden className="size-5" /></button></Panel>
}
