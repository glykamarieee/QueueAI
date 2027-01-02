import { Clock, Ticket } from "lucide-react"
import type { Metadata } from "next"
import { MessageForm } from "@/components/message-form"
export const metadata: Metadata = { title: "Contact", description: "Write to the people who make Ducq." }
export default function Page() {
  return <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 pt-32 sm:px-6 sm:pt-40 lg:grid-cols-2 lg:gap-16"><div><h1 className="text-[clamp(2.5rem,6vw,4rem)] font-bold tracking-[-0.045em]">Write to us</h1><p className="mt-4 max-w-md text-xl text-soft">Questions about Ducq, or about using it at your place.</p>
    <ul className="mt-8 space-y-5">{([[Ticket, "About your ticket?", "Please ask the place you are visiting. They run the line."], [Clock, "How do we answer?", "By email. We do not have a phone line or live chat with a person."]] as const).map(([Icon, t, d]) => <li key={t} className="grid grid-cols-[2.25rem_1fr]"><Icon aria-hidden className="mt-0.5 size-6 text-brand-ink" /><div><h2 className="text-lg">{t}</h2><p className="text-soft">{d}</p></div></li>)}</ul></div><MessageForm kind="contact" /></div>
}
