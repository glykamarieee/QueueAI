import { HeroTicket } from "@/components/hero-ticket"
import { ButtonLink } from "@/components/ui"

const people = [
  { who: "People waiting", what: "Scan a code or pick a place, then leave the line. The ticket shows how many are ahead, a time range, and where to go when called. No account needed." },
  { who: "People at the counter", what: "One button calls the next person. Recall, hold, transfer or mark someone as missed. Two counters can never call the same ticket." },
  { who: "People running the place", what: "Set up branches, services, hours and staff. See real waits, busy hours and what one more counter would change." },
]
export default function Home() {
  return (
    <>
      <section className="grid items-center gap-x-12 gap-y-12 py-4 lg:grid-cols-[1.15fr_1fr] lg:py-12">
        <div>
          <h1 className="text-[clamp(2.6rem,7vw,4.75rem)] font-extrabold leading-[0.98] tracking-[-0.035em]">Take a number. Wait where you like.</h1>
          <p className="mt-6 max-w-[34rem] text-lg text-soft">Join the queue from your phone, watch your place move, and come back when it is nearly your turn.</p>
          <div className="mt-8 flex flex-wrap gap-3"><ButtonLink href="/explore" size="lg">Find a place</ButtonLink><ButtonLink href="/signup/organization" size="lg" variant="secondary">Set up your organization</ButtonLink></div>
        </div>
        <HeroTicket />
      </section>
      <section aria-label="Who it is for" className="mt-10 border-t border-line">
        {people.map((p) => <div key={p.who} className="grid gap-x-12 gap-y-1 border-b border-line py-7 md:grid-cols-[1fr_1.6fr]"><h2 className="text-2xl">{p.who}</h2><p className="max-w-[60ch] text-lg text-soft">{p.what}</p></div>)}
      </section>
      <section className="my-14 max-w-[62ch]"><h2 className="text-2xl">A fair order, in the open</h2>
        <p className="mt-3 text-lg text-soft">Tickets are called in the order people joined. Places can confirm priority for groups such as seniors, pregnant visitors and people with disabilities, but after a set number of priority tickets the next regular ticket is always called. Every exception needs a reason and is logged.</p></section>
    </>
  )
}
