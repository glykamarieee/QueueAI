import Link from "next/link"
import { cn } from "./ui"
/** A ticket holding a line of three. The front one is amber: it is their turn. */
export const Mark = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 32 32" className={cn("size-8", className)} aria-hidden><path d="M3 9a4 4 0 0 1 4-4h18a4 4 0 0 1 4 4v3.4a3.6 3.6 0 0 0 0 7.2V23a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4v-3.4a3.6 3.6 0 0 0 0-7.2z" fill="#2460f5" /><circle cx="10.4" cy="16" r="2" fill="#fff" fillOpacity=".7" /><circle cx="15.8" cy="16" r="2.4" fill="#fff" /><circle cx="22" cy="16" r="3" fill="#ffb020" /></svg>
)
export const Brand = ({ href = "/", compact }: { href?: string; compact?: boolean }) => (
  <Link href={href} className="inline-flex min-h-11 items-center gap-2 rounded-full pr-1 text-xl font-bold tracking-[-0.04em]"><Mark /><span className={compact ? "max-[400px]:sr-only" : ""}>QueueAI</span></Link>
)
