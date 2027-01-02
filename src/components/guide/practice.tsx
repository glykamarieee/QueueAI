"use client"
import { useState } from "react"
import { Badge, Button, cn } from "@/components/ui"
import { QueueLine } from "@/components/ticket"

const CUSTOMER = [["Take a practice ticket", "", ""], ["Move the line", "2 people ahead", "About 8 to 12 min"], ["Move the line", "1 person ahead", "About 4 to 6 min"], ["Call me", "You are next", "Please stay close by"], ["I am here", "Go to Counter 2", "It is your turn now"], ["Start again", "Visit complete", "That is all there is to it"]] as const
const STAFF = [["Call next customer", "1 waiting for this counter", ""], ["Start service", "Called to your counter", "Their phone and the screen show it too"], ["Complete service", "Being served", "The time is counted for your reports"], ["Start again", "Visit complete", "The next person is ready"]] as const
/** A ticket that exists only in this card. Nothing is sent or saved. */
export function Practice({ kind }: { kind: "customer" | "staff" }) {
  const list = kind === "customer" ? CUSTOMER : STAFF, [at, setAt] = useState(0), [button, title, note] = list[at]
  const end = at === list.length - 1, now = kind === "customer" ? at === 4 : at === 1, shown = kind === "staff" || at > 0
  return <div className="mt-4 rounded-[20px] bg-sunken p-4">
    <div className="flex items-start justify-between gap-3"><Badge tone="signal">Practice only</Badge>{end && <span className="-rotate-6 animate-call rounded-lg border-3 border-good px-2 font-extrabold text-good">Done</span>}</div>
    <div aria-live="polite" className="mt-3 min-h-27">
      {shown ? <div key={kind === "customer" ? "t" : Math.min(at, 1)} className={kind === "customer" ? "animate-print" : "animate-enter"}>
        <div className={cn("flex items-baseline justify-between gap-3 rounded-2xl px-4 py-2 transition-colors duration-300", now ? "bg-signal text-on-signal" : "bg-brand text-white")}><span className="sr-only">Practice ticket </span><span className="text-4xl font-extrabold tracking-tighter">P-001</span></div>
        <p className="mt-2 font-bold">{title}</p>{note && <p className="text-sm text-soft">{note}</p>}
        {kind === "customer" && at < 5 && <QueueLine ahead={Math.max(0, 3 - at)} now={now} />}</div>
        : <p className="pt-3 text-soft">Your ticket will print here.</p>}
    </div>
    <Button variant={button.startsWith("Call") ? "signal" : "primary"} className="mt-3 w-full" onClick={() => setAt(end ? 0 : at + 1)}>{button}</Button>
  </div>
}
