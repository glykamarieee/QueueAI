"use client"
import { ArrowUp, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { ask, type Answer } from "@/app/actions/knowledge"
import { Reply } from "@/components/ask"
import { Duck } from "@/components/brand"
import { buttonClass, Button, Notice } from "@/components/ui"
import { helpFor, type Help } from "@/lib/help"

type Turn = { question: string; reply?: { help: Help | null } | { answer: Answer } }
const IDEAS = { org: ["Who is waiting now?", "What are our busiest hours?", "How do I invite staff?"], place: ["What do I need to bring?", "How long will I wait?", "How do I get alerts?"], site: ["How do I take a ticket?", "How do I get alerts?", "Can I use this for my business?"] }

/** In a workspace it asks about that organization, at a place it reads that place's public documents, and anywhere it knows Ducq itself. */
export default function Chat({ org, close, hide }: { org?: string; close: () => void; hide: () => void }) {
  const [turns, setTurns] = useState<Turn[]>([]), [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null), list = useRef<HTMLDivElement>(null)
  const [code] = useState(() => [...document.querySelectorAll<HTMLElement>("[data-place]")].find((e) => e.getClientRects().length)?.dataset.place) // earlier pages stay in the document, hidden

  useEffect(() => input.current?.focus({ preventScroll: true }), [])
  useEffect(() => { const el = list.current; if (el && turns.length) el.scrollTo({ top: el.scrollHeight, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" }) }, [turns])

  async function send(text: string) {
    const question = text.trim()
    if (question.length < 2 || busy) return
    setBusy(true); setTurns((t) => [...t, { question }])
    const known = helpFor(question)
    let reply: Turn["reply"] = { help: known }
    if (org || code) {
      const answer = await ask(org ? { org } : { code: code! }, question).catch((): Answer => ({ ok: false, error: "No connection to the server. Try again." }))
      if (answer.ok ? answer.facts || answer.sources.length : !known) reply = { answer }
    } else await new Promise((done) => setTimeout(done, 350)) // long enough to see that it is looking
    setTurns((t) => [...t.slice(0, -1), { question, reply }]); setBusy(false)
  }
  return <section role="dialog" aria-label="Puddle, the Ducq helper" onKeyDown={(e) => { if (e.key === "Escape") { e.stopPropagation(); close() } }}
    className="no-print fixed inset-x-0 bottom-0 z-50 flex h-[min(40rem,88dvh)] origin-bottom-right animate-sheet flex-col overflow-hidden rounded-t-[28px] bg-surface shadow-float ring-1 ring-line sm:inset-x-auto sm:bottom-5 sm:right-5 sm:h-[min(38rem,calc(100dvh-7rem))] sm:w-[25rem] sm:animate-enter sm:rounded-[28px]">
    <header className="flex shrink-0 items-center justify-between border-b border-line py-3 pl-5 pr-3">
      <div className="flex items-center gap-3"><span className="grid size-11 place-items-center overflow-hidden rounded-full bg-[#cbe8f0]"><Duck pose="face" soon className="w-full" /></span><p className="leading-tight"><b className="block text-lg tracking-tight">Puddle</b><span className="text-sm text-soft">Your Ducq helper</span></p></div>
      <button type="button" aria-label="Close helper" onClick={close} className="grid size-11 place-items-center rounded-full hover:bg-sunken"><X aria-hidden className="size-5" /></button>
    </header>
    <div ref={list} tabIndex={0} role="log" aria-label="Conversation" className="flex-1 space-y-4 overflow-y-auto p-5">
      <p className="w-fit max-w-[90%] rounded-[20px] rounded-tl-md bg-sunken px-4 py-3">{org ? "Hi! Ask me about your queues, your documents, or how Ducq works." : code ? "Hi! Ask me about this place, your ticket, or how Ducq works." : "Hi! I am Puddle. Ask me how Ducq works."}</p>
      {turns.map((t, i) => <div key={i} className="space-y-3">
        <p className="ml-auto w-fit max-w-[85%] animate-enter break-words rounded-[20px] rounded-br-md bg-brand px-4 py-2.5 text-white"><span className="sr-only">You: </span>{t.question}</p>
        {!t.reply ? <p className="w-fit rounded-[20px] bg-sunken px-4 py-3"><span className="sr-only">Looking</span><span aria-hidden className="flex gap-1.5 py-1.5">{[0, 1, 2].map((d) => <span key={d} className="size-2 animate-pulse-soft rounded-full bg-soft" style={{ animationDelay: `${d * 200}ms` }} />)}</span></p>
          : "answer" in t.reply ? <div className="animate-enter break-words rounded-[20px] rounded-tl-md bg-sunken p-4"><Reply chat result={{ ...t.reply.answer, question: t.question }} /></div>
          : t.reply.help ? <div className="w-fit max-w-[92%] animate-enter rounded-[20px] rounded-tl-md bg-sunken px-4 py-3"><p className="font-bold">{t.reply.help.title}</p><p className="mt-1">{t.reply.help.text}</p>{t.reply.help.href && <Link href={t.reply.help.href} onClick={close} className={`${buttonClass({ variant: "secondary", size: "sm" })} mt-3 min-h-11`}>{t.reply.help.link}</Link>}</div>
          : <Notice tone="neutral" className="w-fit max-w-[92%] animate-enter">I do not know that one. {org || code ? "Please ask a staff member" : "Try other words"}, or ask me about tickets, waiting times, alerts, bookings or accounts.</Notice>}
      </div>)}
      {!turns.length && <ul className="flex flex-wrap gap-2">{IDEAS[org ? "org" : code ? "place" : "site"].map((q) => <li key={q}><Button size="sm" variant="secondary" className="min-h-11" onClick={() => void send(q)}>{q}</Button></li>)}</ul>}
    </div>
    <form className="shrink-0 border-t border-line p-3 pb-[max(0.5rem,env(safe-area-inset-bottom))]" onSubmit={(e) => { e.preventDefault(); const text = input.current!.value; if (text.trim().length > 1 && !busy) { input.current!.value = ""; void send(text) } }}>
      <div className="flex gap-2"><input ref={input} aria-label="Your question" placeholder="Type your question" maxLength={500} autoComplete="off" className="min-h-12 min-w-0 flex-1 rounded-full border border-line bg-sunken px-5 placeholder:text-soft" />
        <button type="submit" aria-label="Send" aria-disabled={busy} className="grid size-12 shrink-0 place-items-center rounded-full bg-brand text-white transition-transform hover:bg-brand-deep active:scale-95 aria-disabled:opacity-55"><ArrowUp aria-hidden /></button></div>
      <button type="button" onClick={hide} className="mx-auto mt-1 block min-h-9 px-3 text-sm text-soft underline underline-offset-2 hover:text-ink">Hide the help button for now</button>
    </form>
  </section>
}
