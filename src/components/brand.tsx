import Link from "next/link"
import { useId } from "react"
import { cn } from "./ui"

const POSES = { hello: 720, ticket: 720, waiting: 720, turn: 720, done: 720, chick1: 400, chick2: 400, face: 640 }
export type Pose = keyof typeof POSES
/** Puddle, the Ducq mascot, and the ducklings. Decoration only, so screen readers skip it. */
export const Duck = ({ pose = "hello", className, soon }: { pose?: Pose; className?: string; /** Load at once, for the first screen. */ soon?: boolean }) => (
  // eslint-disable-next-line @next/next/no-img-element -- small local pictures, already sized for the web
  <img src={`/ducks/${pose}.webp`} alt="" width={POSES[pose]} height={POSES[pose]} loading={soon ? "eager" : "lazy"} decoding="async" draggable={false} className={cn("h-auto select-none", className)} />
)
/** The handwritten name. The three dots are the line: the big orange one is next. */
export function Wordmark({ white, className }: { white?: boolean; className?: string }) {
  const id = useId()
  return <svg viewBox="-40 -95 605 285" className={cn("h-9 w-auto", className)} fill="none" aria-hidden>
    {!white && <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" y1="-60" x2="520" y2="190"><stop style={{ stopColor: "var(--color-brand-ink)" }} /><stop offset=".45" stopColor="#0a8fe0" /><stop offset="1" stopColor="#36b9ee" /></linearGradient>}
    <g stroke={white ? "#fff" : `url(#${id})`} strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" transform="matrix(1 0 -.14 1 12 0)">
      <path d="M100 34C91 12 73 0 50 0C22 0 0 22 0 50S22 100 50 100C78 100 100 78 100 48V-76V66C100 88 110 100 125 100C146 100 157 62 158 2V60C158 85 173 100 195 100C219 100 236 83 236 56V2V68C236 89 246 100 259 100C271 100 279 90 284 72" />
      <path d="M370 22C361 8 347 0 330 0C302 0 280 22 280 50S302 100 330 100C356 100 376 88 398 62" />
      <path d="M496 34C487 12 469 0 446 0C418 0 396 22 396 50S418 100 446 100C474 100 496 78 496 48V2V140C496 172 522 180 544 156" />
    </g>
    <circle cx="306" cy="163" r="10" fill="#9cd3ff" /><circle cx="348" cy="163" r="15" fill={white ? "#fff" : "#0a8fe0"} /><circle cx="402" cy="163" r="21" fill="#ffa62b" />
  </svg>
}
export const Brand = ({ href = "/" }: { href?: string }) => <Link href={href} aria-label="Ducq" className="inline-flex min-h-11 items-center rounded-full pr-1"><Wordmark /></Link>
