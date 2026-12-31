"use client"
import { useEffect, useState } from "react"
import { TicketCard } from "./ticket"
/** Plays once from "3 ahead" to "called". Marked as an example because it is not live data. */
export function HeroTicket() {
  const [ahead, setAhead] = useState(3)
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let n = 3
    const t = setInterval(() => { setAhead(--n); if (n <= -1) clearInterval(t) }, 1500)
    return () => clearInterval(t)
  }, [])
  const called = ahead < 0
  return (
    <figure className="mx-auto w-full max-w-md">
      <TicketCard label="B-042" place="Riverside Clinic" service="Consultation" now={called} className={called ? "animate-call" : ""}>
        <p className="text-2xl font-bold">{called ? "Go to Counter 2" : ahead === 0 ? "You are next" : `${ahead} ${ahead === 1 ? "person" : "people"} ahead of you`}</p>
        <p className="mt-1 text-soft">{called ? "It is your turn now." : ahead === 0 ? "Please stay close by." : `About ${ahead * 5} to ${ahead * 7} min`}</p>
        <div aria-hidden className="mt-5 flex gap-1.5">{[3, 2, 1, 0].map((i) => <span key={i} className={`h-2 flex-1 rounded-full transition-colors duration-500 ${ahead < i || called ? "bg-navy" : "bg-sunken"}`} />)}</div>
      </TicketCard>
      <figcaption className="mt-4 text-center text-sm text-soft">Example ticket</figcaption>
    </figure>
  )
}
