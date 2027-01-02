import Link from "next/link"
import { Wordmark } from "./brand"

const LINKS = [
  ["Customers", [["/explore", "Find a place"], ["/customer", "My tickets"], ["/signup", "Create account"], ["/login", "Sign in"]]],
  ["Organizations", [["/signup/organization", "Register"], ["/#counters", "What you get"], ["/kiosk", "Open a kiosk"], ["/display", "Open a waiting room screen"]]],
  ["Support", [["/help", "Help Center"], ["/#questions", "Questions"], ["/contact", "Contact"], ["/report", "Report a problem"]]],
  ["Ducq", [["/about", "About"], ["/#how", "How it works"], ["/#get", "Get the app"], ["/terms", "Terms"], ["/privacy", "Privacy"]]],
] as const

export const SiteFooter = () => (
  <footer className="on-dark bg-night text-white"><div className="mx-auto max-w-6xl px-5 pb-28 pt-16 sm:px-6 md:pb-10 md:pt-20">
    <div className="grid gap-12 lg:grid-cols-[1fr_2.4fr]"><div><Wordmark white className="h-16" /><p className="mt-4 max-w-[18rem] text-lg text-white/75">Get your ducks in a row.</p></div>
      <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">{LINKS.map(([name, links]) => <nav key={name} aria-label={name}><p className="mb-2 font-bold">{name}</p>{links.map(([h, l]) => <Link key={h} href={h} className={`flex min-h-11 items-center text-white/75 transition-colors hover:text-white ${h === "/#get" ? "web-only" : ""}`}>{l}</Link>)}</nav>)}</div></div>
    <p className="mt-14 border-t border-white/15 pt-6 text-white/75">Free for everyone who waits. © 2027 Ducq</p></div></footer>
)
