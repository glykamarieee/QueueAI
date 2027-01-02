"use client"
import dynamic from "next/dynamic"
import { MessageCircleQuestion } from "lucide-react"
import { usePathname } from "next/navigation"
import { useCallback, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "@/components/ui"

const Chat = dynamic(() => import("./chat"), { ssr: false })
const KEY = "helper-hidden", hear = new Set<() => void>()
const isHidden = () => { try { return sessionStorage.getItem(KEY) === "1" } catch { return false } }
/** The help button in the corner. The chat itself loads when it is opened. */
export function Helper({ bar, orgs }: { bar: boolean; orgs: Record<string, string> }) {
  const path = usePathname(), button = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false)
  const hidden = useSyncExternalStore(useCallback((f) => { hear.add(f); return () => hear.delete(f) }, []), isHidden, () => false)
  const slug = path.match(/^\/o\/([^/]+)/)?.[1], org = slug ? orgs[slug] : undefined
  const close = useCallback(() => { setOpen(false); setTimeout(() => button.current?.focus(), 0) }, [])
  const hide = () => { try { sessionStorage.setItem(KEY, "1") } catch { /* stays until the page is reloaded */ } setOpen(false); hear.forEach((f) => f()) }
  if (hidden || /^\/(onboarding|invite|start)/.test(path)) return null
  return <>
    {!open && <button ref={button} type="button" onClick={() => setOpen(true)} aria-label="Ask QueueAI for help" className={cn("no-print group fixed right-3 z-30 grid size-14 place-items-center rounded-full bg-pop text-white shadow-float transition-transform duration-200 hover:scale-105 active:scale-95 sm:right-5 md:bottom-5", bar ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)]" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))]")}> <MessageCircleQuestion aria-hidden className="size-6" /></button>}
    {open && <Chat org={org} close={close} hide={hide} />}
  </>
}
