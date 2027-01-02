import { BellRing, CalendarDays, Check, ChevronDown, MapPin, Ticket, UserRound } from "lucide-react"
import type { ReactNode } from "react"
import { cn } from "./ui"

/** A phone drawn in code, so its screen stays sharp at any size. The inside is a picture: nothing in it can be pressed. */
export const Phone = ({ label, children, className }: { label: string; children: ReactNode; className?: string }) => (
  <div role="img" aria-label={label} className={cn("phone relative h-[650px] w-[316px] shrink-0 select-none rounded-[54px] p-[11px] max-[380px]:[zoom:0.84]", className)}>
    <span aria-hidden className="absolute -left-[3px] top-[132px] h-14 w-[3px] rounded-l bg-[#59657c]" /><span aria-hidden className="absolute -right-[3px] top-[168px] h-20 w-[3px] rounded-r bg-[#59657c]" />
    <div aria-hidden className={cn("relative h-full overflow-hidden rounded-[43px] bg-paper text-[15px] leading-normal text-ink")}>
      <div className={cn("absolute inset-x-0 top-0 z-20 flex h-11 items-center justify-between px-7 text-[13px] font-bold")}><span>9:41</span><span className="flex items-center gap-1"><i className="h-2.5 w-[3px] rounded-full bg-current opacity-60" /><i className="h-3 w-[3px] rounded-full bg-current" /><i className="ml-1 h-3 w-6 rounded-[4px] border-[1.5px] border-current p-px"><i className="block h-full w-4/5 rounded-[1.5px] bg-current" /></i></span></div>
      <span className="absolute left-1/2 top-2.5 z-20 h-7 w-[92px] -translate-x-1/2 rounded-full bg-black" />
      {children}
    </div>
  </div>
)
const Dots = ({ ahead }: { ahead: number }) => <div className="mt-4 flex items-center gap-[7px]">{Array.from({ length: 8 }, (_, i) => <i key={i} className={cn("rounded-full transition-all duration-500", i === ahead ? "size-4 bg-signal" : i < ahead ? "size-2.5 bg-brand" : "size-2.5 bg-line")} />)}</div>

/** Scanning the code opens this. */
export const JoinScreen = () => <div className="flex h-full flex-col bg-paper px-5 pb-6 pt-16">
  <p className="flex items-center gap-1.5 text-[13px] font-semibold text-soft"><MapPin className="size-3.5" />Riverside Clinic</p>
  <p className="mt-1 text-[27px] font-bold leading-tight tracking-[-0.04em]">Consultation</p>
  <div className="mt-5 grid grid-cols-2 rounded-[22px] bg-surface p-4 shadow-lift"><p><span className="text-[12px] text-soft">Waiting now</span><b className="block text-[24px] tracking-tight">5</b></p><p><span className="text-[12px] text-soft">Expected wait</span><b className="block whitespace-nowrap text-[17px] leading-9 tracking-tight">20 to 30 min</b></p></div>
  <p className="mt-5 text-[13px] font-semibold">Your name (optional)</p><p className="mt-1.5 rounded-[14px] bg-sunken px-4 py-3">Maria</p>
  <p className="mt-4 text-[13px] font-semibold">Lane</p><p className="mt-1.5 flex items-center justify-between rounded-[14px] bg-sunken px-4 py-3">Regular<ChevronDown className="size-4 text-soft" /></p>
  <p className="mt-auto rounded-full bg-brand py-3.5 text-center font-bold text-white">Get my ticket</p>
</div>
/** The ticket while waiting. */
export const WaitScreen = ({ label = "B-042", ahead = 4, wait = "15 to 21 min", name = "Consultation" }: { label?: string; ahead?: number; wait?: string; name?: string }) => <div className="flex h-full flex-col bg-paper px-4 pb-4 pt-16">
  <div className="rounded-t-[24px] bg-brand px-5 pb-5 pt-5 text-white ticket-top"><p className="text-[13px] font-semibold">Riverside Clinic</p><p className="text-[13px]">{name}</p><p className="mt-3 text-[68px] font-extrabold leading-none tracking-[-0.06em] tabular-nums">{label}</p></div>
  <div className="tear ticket-bottom relative bg-surface px-5 pb-8 pt-6"><p className="text-[21px] font-bold leading-tight tracking-tight">{ahead ? `${ahead} ${ahead === 1 ? "person" : "people"} ahead of you` : "You are next"}</p><p className="mt-1 text-soft">{ahead ? `About ${wait}` : "Stay close to the counters"}</p><Dots ahead={ahead} /></div>
  <div className="mt-4 flex items-center gap-3 rounded-[20px] bg-surface p-3.5 shadow-lift"><span className="grid size-9 place-items-center rounded-full bg-good-tint text-good"><BellRing className="size-4" /></span><span><b className="block text-[14px]">Alerts are on</b><span className="text-[12px] text-soft">You can close the app</span></span></div>
  <div className="mt-3 flex items-center justify-between px-1.5 text-[13px]"><span className="text-soft">Being served now</span><b className="tabular-nums">B-{String(Number(label.slice(2)) - ahead - 1).padStart(3, "0")}</b></div>
  <div className="mt-auto grid grid-cols-4 rounded-[26px] bg-surface p-1.5 text-soft shadow-lift">{[Ticket, MapPin, CalendarDays, UserRound].map((Icon, i) => <span key={i} className={cn("grid h-11 place-items-center rounded-[20px]", !i && "bg-brand-tint text-brand-ink")}><Icon className="size-5" /></span>)}</div>
</div>
/** Amber means go. */
export const CallScreen = ({ label = "B-042", counter = "Counter 2" }: { label?: string; counter?: string }) => <div className="flex h-full flex-col bg-signal px-6 pb-7 pt-20 text-on-signal">
  <p className="text-[17px] font-semibold">It is your turn</p><p className="mt-1 text-[46px] font-extrabold leading-[0.95] tracking-[-0.055em]">Go to<br />{counter}</p>
  <div className="mt-auto border-t-2 border-dashed border-on-signal/35 pt-5"><p className="text-[13px] font-semibold">Show this number</p><p className="text-[74px] font-extrabold leading-none tracking-[-0.06em] tabular-nums">{label}</p></div>
</div>
export const ServedScreen = ({ label = "B-042", counter = "Counter 2" }: { label?: string; counter?: string }) => <div className="flex h-full flex-col items-center justify-center bg-paper px-6 text-center">
  <span className="grid size-16 place-items-center rounded-full bg-good-tint text-good"><Check className="size-7" strokeWidth={3} /></span><p className="mt-5 text-[25px] font-bold leading-tight tracking-tight">You are being served</p><p className="mt-1 text-soft">{label}, {counter}</p>
</div>
