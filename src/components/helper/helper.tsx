"use client"
import dynamic from "next/dynamic"
import { usePathname } from "next/navigation"
import { useCallback, useRef, useState, useSyncExternalStore } from "react"
import { cn } from "@/components/ui"

const Chat = dynamic(() => import("./chat"), { ssr: false })
const KEY = "helper-hidden", hear = new Set<() => void>()
const isHidden = () => { try { return sessionStorage.getItem(KEY) === "1" } catch { return false } }
/** The robot in the corner. Only a small picture loads with the page; the chat and its live 3D robot load when it is opened. */
export function Helper({ bar, orgs }: { bar: boolean; orgs: Record<string, string> }) {
  const path = usePathname(), button = useRef<HTMLButtonElement>(null), [open, setOpen] = useState(false)
  const hidden = useSyncExternalStore(useCallback((f) => { hear.add(f); return () => hear.delete(f) }, []), isHidden, () => false)
  const slug = path.match(/^\/o\/([^/]+)/)?.[1], org = slug ? orgs[slug] : undefined
  const close = useCallback(() => { setOpen(false); setTimeout(() => button.current?.focus(), 0) }, [])
  const hide = () => { try { sessionStorage.setItem(KEY, "1") } catch { /* stays until the page is reloaded */ } setOpen(false); hear.forEach((f) => f()) }
  if (hidden || /^\/(onboarding|invite|start)/.test(path)) return null
  return <>
    {!open && <button ref={button} type="button" onClick={() => setOpen(true)} aria-label="Ask QueueAI for help" className={cn("no-print group fixed right-3 z-30 size-15 rounded-full md:size-18 bg-surface shadow-float ring-1 ring-line transition-transform duration-200 hover:scale-105 active:scale-95 sm:right-5 md:bottom-5", bar ? "bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)]" : "bottom-[max(0.75rem,env(safe-area-inset-bottom))]")}>
      {/* eslint-disable-next-line @next/next/no-img-element -- a small local picture */}
      <img src="/stills/robot.webp" alt="" width={144} height={144} className="absolute inset-x-0 -top-4 mx-auto w-full animate-hover scale-115" /></button>}
    {open && <Chat org={org} close={close} hide={hide} />}
  </>
}
