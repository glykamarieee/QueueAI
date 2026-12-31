import type { ReactNode } from "react"
import { cn } from "./ui"
/** The paper ticket used across the product. Amber always means "go now". */
export const TicketCard = ({ label, place, service, now, children, className }: { label: string; place: string; service: string; now?: boolean; children: ReactNode; className?: string }) => (
  <div className={cn("w-full max-w-md drop-shadow-[0_14px_22px_rgb(32_38_45/0.16)]", className)}>
    <div className={cn("ticket-top rounded-t-panel px-6 pb-6 pt-5 transition-colors duration-500 print:bg-white print:text-black", now ? "bg-signal text-ink" : "bg-navy text-white")}>
      <p className="font-semibold">{place}</p><p className={now ? "" : "text-white/85 print:text-black"}>{service}</p>
      <p className="mt-4 text-[clamp(3.75rem,19vw,6.5rem)] font-extrabold leading-[0.95] tracking-tighter tabular-nums"><span className="sr-only">Ticket </span>{label}</p>
    </div>
    <div className="ticket-bottom relative rounded-b-panel bg-surface px-6 pb-6 pt-7 before:absolute before:inset-x-4 before:top-0 before:border-t-2 before:border-dashed before:border-line">{children}</div>
  </div>
)
