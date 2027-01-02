"use client"
import { BellRing } from "lucide-react"
import { Duck } from "@/components/brand"
import Link from "next/link"
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react"
import { time, turnTime, waitBasis, waitRange } from "@/lib/format"
import { needsHomeScreen, pushSupported, turnOnPush } from "@/lib/push"
import { keepTicket } from "@/lib/open-ticket"
import { attempt, call } from "@/lib/supabase/client"
import type { TicketPublic } from "@/lib/types"
import { AppOffer } from "./app-offer"
import { ActionButton, ActionForm, CopyButton, useLive } from "./client"
import { priorityRule } from "./join-form"
import { Qr } from "./qr"
import { Confetti } from "./confetti"
import { Errand } from "./errand"
import { QueueLine, TicketCard } from "./ticket"
import { Button, ButtonLink, Field, Notice, Panel, Textarea } from "./ui"

let audio: AudioContext | undefined
/** Two short tones. Browsers allow sound only after the person has tapped the page. */
export function chime() {
  if (!audio || audio.state !== "running") return
  for (const [i, f] of [660, 880].entries()) {
    const o = audio.createOscillator(), g = audio.createGain(), at = audio.currentTime + i * 0.22
    o.frequency.value = f; g.gain.setValueAtTime(0.25, at); g.gain.exponentialRampToValueAtTime(0.001, at + 0.4)
    o.connect(g).connect(audio.destination); o.start(at); o.stop(at + 0.4)
  }
}
export function allowSound() { try { audio ??= new AudioContext(); void audio.resume() } catch { /* no sound on this device */ } }

function next(t: TicketPublic): { title: string; body: string } {
  switch (t.status) {
    case "waiting": return t.service_paused ? { title: "This service is paused", body: "You keep your place. We will carry on when it reopens." }
      : t.head_back ? { title: "Head back now", body: t.ahead === 0 ? "You are next." : `${t.ahead} ${t.ahead === 1 ? "person" : "people"} ahead of you.` }
      : t.ahead === 0 ? { title: "You are next", body: "Please stay close to the counters." }
      : { title: `${t.ahead} ${t.ahead === 1 ? "person" : "people"} ahead of you`, body: t.estimate ? `${waitRange(t.estimate)}. You can wait anywhere.` : "" }
    case "called": return { title: `Go to ${t.counter ?? "the counter"}`, body: t.call_count > 1 ? "This is a repeat call. Please go now." : "It is your turn. Show this number." }
    case "serving": return { title: "You are being served", body: t.counter ? `At ${t.counter}.` : "" }
    case "paused": return { title: "Your ticket is on hold", body: "Staff will call you again. You keep your place in the queue." }
    case "completed": return { title: "Visit complete", body: "Thank you for waiting with us." }
    case "cancelled": return { title: "Ticket cancelled", body: "You are no longer in the queue." }
    case "no_show": return { title: "You missed your turn", body: "Staff called you, but you were not at the counter. You can join again or speak to staff." }
  }
}
const noChange = () => () => {}

export function LiveTicket({ token, initial }: { token: string; initial: TicketPublic }) {
  const load = useCallback(() => call<TicketPublic | null>("ticket_public", { p_token: token }), [token])
  const active = !["completed", "cancelled", "no_show"].includes(initial.status)
  const { data, failed, refresh } = useLive(load, active ? 5 : 60, initial)
  const t = data ?? initial
  const { title, body } = next(t)
  const now = t.status === "called", turn = t.status === "waiting" && !t.service_paused && t.ahead && t.estimate ? turnTime(t.estimate, t.as_of, t.timezone) : null
  const open = !["completed", "cancelled", "no_show"].includes(t.status), place = `${t.service}, ${t.organization}`
  useEffect(() => keepTicket({ token, label: t.label, place }, open), [token, t.label, place, open])
  const calls = `${t.status}-${t.call_count}-${t.head_back}`, seen = useRef(calls)
  const permission = useSyncExternalStore(noChange, () => ("Notification" in window ? Notification.permission : "unsupported"), () => "unsupported")
  const canPush = useSyncExternalStore(noChange, pushSupported, () => false), iphone = useSyncExternalStore(noChange, needsHomeScreen, () => false)
  const [asked, setAsked] = useState<"" | "working" | "page" | "push">("")
  async function alerts() {
    allowSound(); setAsked("working")
    const allowed = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission
    chime()
    setAsked(allowed === "granted" && canPush && (await turnOnPush(token)).ok ? "push" : "page")
  }

  const [cheer, setCheer] = useState(false)
  useEffect(() => { document.title = now ? `Your turn: ${t.label}` : t.status === "waiting" ? `${t.ahead} ahead: ${t.label}` : `${t.label} | Ducq` }, [now, t.label, t.status, t.ahead])
  useEffect(() => {
    if (seen.current === calls) return
    seen.current = calls
    if (!now && !t.head_back) return
    chime(); navigator.vibrate?.([200, 100, 200])
    if ("Notification" in window && Notification.permission === "granted") void navigator.serviceWorker?.ready.then((r) => r.showNotification(`${now ? "Your turn" : "Head back now"}: ${t.label}`, { body: title, tag: `/t/${token}`, icon: "/icon-192.png", data: { path: `/t/${token}` } })).catch(() => {})
  }, [calls, now, t.head_back, t.label, title, token])

  return (
    <div className="mx-auto grid max-w-4xl items-start gap-8 md:grid-cols-[1.2fr_1fr]">
      <div className="min-w-0">
        <h1 className="sr-only">Your ticket {t.label}</h1>
        <TicketCard label={t.label} place={`${t.organization}, ${t.branch}`} service={t.service} now={now} done={t.status === "completed"} className={now ? "animate-call" : "animate-print"}>
          <div className="flex items-center justify-between gap-3"><div aria-live="assertive" aria-atomic className="min-w-0"><p className="text-2xl font-bold">{title}</p><p className="mt-1">{body}</p></div>{t.status === "completed" && <Duck pose="done" soon className="-my-4 w-28 shrink-0 animate-call" />}</div>
          {["waiting", "called"].includes(t.status) && !t.service_paused && <QueueLine ahead={now ? 0 : t.ahead ?? 0} now={now} />}
          {t.status === "waiting" && t.priority_requested && <p className="mt-3 rounded-control bg-signal-tint px-3 py-2 text-signal-ink">Priority requested. You are in the regular lane until staff confirm it.</p>}
          {turn && <p className="mt-4 flex flex-wrap items-baseline justify-between gap-x-3 rounded-control bg-brand-tint px-4 py-3"><span className="font-semibold">Your turn, predicted</span><span className="text-xl font-bold tabular-nums">{turn}</span></p>}
          {t.status === "waiting" && t.estimate && <p className="mt-3 text-sm text-soft">{waitBasis(t.estimate)}</p>}
          <p className="mt-4 text-sm text-soft">Joined at {time(t.joined_at, t.timezone)}. {failed ? "" : `Updated ${time(t.as_of, t.timezone)}.`}</p>
        </TicketCard>
        {failed && <Notice tone="bad" role="status" className="mt-5 max-w-md">Live updates stopped. Your place is safe. Reconnecting.</Notice>}
        {t.announcement && <Notice tone="signal" className="mt-5 max-w-md">{t.announcement}</Notice>}
      </div>
      <div className="space-y-5">
        {["waiting", "paused"].includes(t.status) && permission !== "unsupported" && permission !== "denied" && (asked === "" || asked === "working") && (
          <Panel><h2 className="text-lg">Get an alert when you are called</h2><p className="mt-1 text-soft">{canPush ? "You can close this page. The alert still comes to this device." : "Works while this page stays open, even behind other apps on most phones."}</p>
            {iphone && <p className="mt-1 text-sm text-soft">On iPhone, first add Ducq to your home screen from the Share menu. Then alerts also work with the page closed.</p>}
            <Button variant="secondary" className="mt-3" disabled={asked === "working"} onClick={alerts}><BellRing className="size-4" aria-hidden />Turn on sound and alert</Button></Panel>)}
        {["waiting", "paused"].includes(t.status) && (asked === "push" || asked === "page") && <Notice tone={asked === "push" ? "good" : "neutral"} role="status">{asked === "push" ? "Alerts are on. You can close this page." : "Keep this page open to get your alert."}</Notice>}
        <Errand token={token} t={t} onDone={refresh} alertsOn={asked === "push" || permission === "granted"} beforeLeaving={() => { if (asked === "" && permission !== "unsupported" && permission !== "denied") void alerts() }} />
        {t.status === "completed" && !t.rated && <Rate token={token} done={() => { setCheer(true); refresh() }} />}
        {t.status === "completed" && t.rated && <Notice tone="good" className="relative">{cheer && <Confetti />}Thanks for your feedback.</Notice>}
        {["completed", "cancelled", "no_show"].includes(t.status) ? <ButtonLink href={`/b/${t.branch_code}`} variant="secondary">Back to {t.branch}</ButtonLink> : (
          <Panel><h2 className="text-lg">Show or share this ticket</h2><p className="mt-1 text-soft">Staff can scan this code. Anyone with the link can follow or cancel the ticket, so share it only with people you trust.</p>
            <Qr path={`/t/${token}`} label={`QR code for ticket ${t.label}`} className="my-3 size-40" />
            <div className="flex flex-wrap gap-2"><CopyButton size="sm" text={typeof window === "undefined" ? "" : location.origin + `/t/${token}`} />
              {t.status !== "serving" && <ActionButton size="sm" variant="danger" onDone={refresh} action={() => attempt("cancel_ticket", { p_token: token }, "Ticket cancelled")} confirm={{ title: `Cancel ticket ${t.label}?`, body: "You will lose your place in the queue. This cannot be undone.", yes: "Cancel ticket" }}>Cancel ticket</ActionButton>}</div></Panel>)}
        <AppOffer />
        {t.status === "waiting" && t.priority_enabled && <p className="text-sm text-soft">{priorityRule(t.priority_ratio)} <Link href={`/b/${t.branch_code}`} className="font-semibold text-brand-ink underline">Branch details</Link></p>}
      </div>
    </div>
  )
}

function Rate({ token, done }: { token: string; done: () => void }) {
  return (
    <Panel><h2 className="mb-3 text-lg">How was your visit?</h2>
      <ActionForm submit="Send feedback" onDone={done} action={(f) => f.get("rating") ? attempt("submit_feedback", { p_token: token, p_rating: Number(f.get("rating")), p_comment: f.get("comment") }, "Feedback sent") : Promise.resolve({ ok: false, error: "Choose a rating from 1 to 5." })}>
        <fieldset><legend className="mb-2 font-semibold">Rating, 5 is best</legend><div className="grid grid-cols-5 gap-2">{[1, 2, 3, 4, 5].map((n) => <label key={n} className="grid min-h-12 cursor-pointer place-items-center rounded-control border border-line bg-sunken transition-colors text-lg font-bold has-checked:border-brand-ink has-checked:bg-brand has-checked:text-white has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink"><input type="radio" name="rating" value={n} className="sr-only" />{n}</label>)}</div></fieldset>
        <Field label="Comment (optional)"><Textarea name="comment" maxLength={1000} /></Field>
      </ActionForm></Panel>
  )
}
