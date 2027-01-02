import type { Metadata } from "next"
import { ButtonLink } from "@/components/ui"
export const metadata: Metadata = { title: "About", description: "Ducq lets people take a ticket from their phone, leave, and come back when it is their turn." }
const KEEP = [["Free for people in line", "You never pay to take a ticket, and you do not need an account."], ["Honest times", "We show a range, and say that it is a prediction. When we do not know, we say so."], ["For every kind of place", "Clinics, schools, offices, banks, shops and restaurants can all use it."]]
export default function Page() {
  const wrap = "mx-auto max-w-6xl px-5 sm:px-6"
  return <><div className={`${wrap} pb-16 pt-32 sm:pt-44`}><h1 className="max-w-[14em] text-[clamp(2.75rem,8vw,6rem)] font-bold leading-[0.98] tracking-[-0.05em]">Waiting should not cost you the day</h1><p className="mt-7 max-w-[40rem] text-xl text-soft">Ducq lets people take a ticket from their phone, leave, and come back when it is their turn. Places get a calmer waiting room and clear numbers.</p></div>
    <section className="on-dark rounded-[40px] bg-brand py-16 text-white md:py-20"><div className={wrap}><h2 className="text-4xl">What we hold on to</h2><dl className="mt-10 grid gap-9 md:grid-cols-3">{KEEP.map(([t, d]) => <div key={t}><dt className="text-2xl font-bold tracking-tight">{t}</dt><dd className="mt-2 text-lg">{d}</dd></div>)}</dl></div></section>
    <div className={`${wrap} flex flex-wrap items-center justify-between gap-6 py-16 md:py-24`}><h2 className="text-4xl">Want it at your place?</h2><div className="flex flex-wrap gap-2.5"><ButtonLink href="/signup/organization" size="lg">Register your organization</ButtonLink><ButtonLink href="/contact" size="lg" variant="secondary">Contact us</ButtonLink></div></div></>
}
