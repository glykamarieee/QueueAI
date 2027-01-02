"use client"
import { Bell, CalendarDays, Clock, Plus, Search, ShieldCheck, Ticket, UserRound } from "lucide-react"
import Link from "next/link"
import { useRef, useState } from "react"
import { HELP, searchHelp, type Topic } from "@/lib/help"
import { Button, cn } from "./ui"

const TOPICS: [Topic, typeof Ticket, string, string][] = [
  ["tickets", Ticket, "Tickets", "Take one, leave the line, or find out what happens if you miss a call."],
  ["time", Clock, "Your time and errands", "How we predict your turn, and when to head back."],
  ["alerts", Bell, "Alerts", "Turn them on, and put Ducq on your home screen."],
  ["appointments", CalendarDays, "Appointments", "Book, change or cancel a time."],
  ["priority", ShieldCheck, "Priority lines", "Who can use them, and how to ask."],
  ["account", UserRound, "Your account", "Password, details, and deleting your account."],
]
const OFTEN = ["If you miss your call", "How long you will wait", "If you are running late", "On your home screen", "Using Ducq at your place"]

/** One list of answers: the common ones first, then whatever topic or words the visitor chooses. */
export function HelpCenter() {
  const [topic, setTopic] = useState<Topic | null>(null), [text, setText] = useState(""), list = useRef<HTMLHeadingElement>(null)
  const words = text.trim(), found = words ? searchHelp(words) : topic ? HELP.filter((h) => h.topic === topic) : OFTEN.flatMap((t) => HELP.filter((h) => h.title === t))
  const show = () => { list.current?.focus({ preventScroll: true }); list.current?.scrollIntoView({ block: "start", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }) }
  return <>
    <div className="on-dark rounded-b-[40px] bg-brand px-5 pb-16 pt-32 text-center text-white sm:pb-20 sm:pt-40">
      <h1 className="text-[clamp(2.25rem,6vw,4rem)] font-bold tracking-[-0.045em]">How can we help?</h1>
      <form role="search" className="mx-auto mt-7 flex max-w-2xl items-center gap-2 rounded-full bg-surface p-1.5 pl-5 text-ink" onSubmit={(e) => { e.preventDefault(); show() }}>
        <Search aria-hidden className="size-5 shrink-0 text-soft" /><input type="search" aria-label="Search the help" value={text} onChange={(e) => setText(e.target.value)} maxLength={120} placeholder="For example: missed my turn" className="min-h-12 min-w-0 flex-1 rounded-full bg-transparent px-2 text-lg placeholder:text-soft" /><Button type="submit" className="min-h-12">Search</Button></form>
      <p className="mt-5">Or press Ask Puddle in the corner.</p></div>
    <div className="mx-auto max-w-6xl px-5 py-16 sm:px-6 md:py-20">
      <h2 className="text-3xl">Choose a topic</h2>
      <ul className="mt-7 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{TOPICS.map(([id, Icon, name, about]) => { const on = !words && topic === id; return <li key={id}><button type="button" aria-pressed={on} onClick={() => { setText(""); setTopic(on ? null : id); if (!on) show() }} className={cn("flex h-full w-full flex-col items-start rounded-panel border p-6 text-left transition-[background-color,border-color] duration-200", on ? "border-brand-ink bg-brand-tint" : "border-transparent bg-sunken hover:border-edge")}><Icon aria-hidden className="size-7 text-brand-ink" /><span className="mt-3 block text-lg font-bold">{name}</span><span className="mt-1 block text-soft">{about}</span></button></li> })}</ul>
      <h2 ref={list} tabIndex={-1} className="mt-16 scroll-mt-28 text-3xl outline-none">{words ? "Answers we found" : topic ? TOPICS.find((t) => t[0] === topic)![2] : "Asked most often"}</h2>
      <p role="status" className="sr-only">{found.length} {found.length === 1 ? "answer" : "answers"}</p>
      {found.length ? <div key={words ? "search" : topic ?? "often"} className="faq mt-4 divide-y divide-line border-b border-line">{found.map((h, i) => <details key={h.title} name="help" open={i === 0} className="group"><summary className="flex min-h-[4.5rem] list-none items-center justify-between gap-4 text-xl font-semibold tracking-tight [&::-webkit-details-marker]:hidden">{h.title}<Plus aria-hidden className="size-6 shrink-0 text-brand-ink transition-transform duration-300 ease-settle group-open:rotate-45" /></summary><div className="max-w-[42rem] pb-6 text-lg text-soft"><p>{h.text}</p>{h.href && <p className="mt-3"><Link href={h.href} className="font-semibold text-brand-ink underline underline-offset-4">{h.link}</Link></p>}</div></details>)}</div>
        : <p className="mt-4 text-lg text-soft">No answer fits those words. Try fewer words, or write to us.</p>}
    </div>
  </>
}
