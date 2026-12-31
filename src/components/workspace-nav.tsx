"use client"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { cn } from "./ui"
export function WorkspaceNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname()
  return <nav aria-label="Workspace" className="no-print -mx-4 mb-8 overflow-x-auto border-b border-line px-4 sm:mx-0 sm:px-0"><ul className="flex gap-1">{items.map((i) => { const on = path === i.href; return <li key={i.href}><Link href={i.href} aria-current={on ? "page" : undefined} className={cn("flex min-h-11 items-center whitespace-nowrap border-b-3 px-3 font-semibold transition-colors", on ? "border-navy text-navy" : "border-transparent text-soft hover:border-edge hover:text-ink")}>{i.label}</Link></li> })}</ul></nav>
}
