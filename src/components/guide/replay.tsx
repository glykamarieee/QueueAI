"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
/** Starts the guide that fits where the person is now. */
export function Replay({ homes, platform, className }: { homes: { base: string; href: string }[]; platform: boolean; className: string }) {
  const path = usePathname(), here = homes.find((h) => path.startsWith(`${h.base}/`))
  const to = here?.href ?? (/^\/(customer|explore|b|j|t|book)(\/|$)/.test(path) ? "/customer" : path === "/platform" && platform ? path : homes[0]?.href ?? (platform ? "/platform" : "/customer"))
  return <Link href={`${to}?guide=1`} className={className}>Replay guide</Link>
}
