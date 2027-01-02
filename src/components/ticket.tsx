import type { ReactNode } from "react"
import { Duck } from "./brand"
import { cn } from "./ui"
/** The paper ticket used across the product. Amber always means "go now". */
export const TicketCard = ({ label, place, service, now, done, children, className }: { label: string; place: string; service: string; now?: boolean; /** Stamped and torn off after the visit. */ done?: boolean; children: ReactNode; className?: string }) => (
  <div className={cn("w-full max-w-md drop-shadow-[0_22px_26px_rgb(4_50_68/0.22)]", className)}>
    <div className={cn("ticket-top relative rounded-t-[28px] px-7 pb-6 pt-6 transition-colors duration-500 print:bg-white print:text-black", now ? "bg-signal text-on-signal" : "bg-brand text-white")}>
      {done && <span aria-hidden className="absolute right-6 top-6 rotate-6 animate-call rounded-xl border-4 border-[#0b8a5c] bg-white px-3 py-0.5 text-2xl font-extrabold tracking-tight text-[#0b8a5c]">Done</span>}
      <p className={cn("font-semibold", done && "pr-28")}>{place}</p><p>{service}</p>
      <p key={label} style={{ fontSize: `min(6.5rem, 21vw, calc((min(100vw - 2rem, 28rem) - 3.5rem) / ${(label.length * 0.64).toFixed(2)}))` }} className="mt-4 whitespace-nowrap font-extrabold leading-[0.95] tracking-[-0.06em] tabular-nums"><span className="sr-only">Ticket </span>{label}</p>
    </div>
    <div className={cn("ticket-bottom tear relative origin-top-left bg-surface px-7 pb-10 pt-7 transition-transform duration-500 ease-settle", done && "translate-y-2 rotate-[1.6deg]")}>{children}</div>
  </div>
)
/** The people ahead as ducklings, and you as Puddle. Hidden from screen readers because the text beside it says the same. */
export function QueueLine({ ahead, now }: { ahead: number; now?: boolean }) {
  const shown = Math.min(ahead, 6)
  return <div aria-hidden className="no-print mt-5 flex items-end gap-1.5 border-b-3 border-line pb-0.5">
    <span className={cn("mr-1 h-9 w-7 rounded-t-lg transition-colors duration-500", now ? "bg-signal" : "bg-line")} />
    {Array.from({ length: shown }, (_, i) => <Duck key={shown - i} pose="chick1" className="-mr-1 w-8 animate-enter" />)}
    {ahead > shown && <span className="pb-1 text-sm font-semibold text-soft">+{ahead - shown}</span>}
    <Duck pose={now ? "turn" : "hello"} className="w-12" />
  </div>
}
