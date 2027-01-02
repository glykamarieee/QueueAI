"use client"
import { useState } from "react"
import { attempt, deviceId } from "@/lib/supabase/client"
import { Duck } from "./brand"
import { ActionForm } from "./client"
import { Button, Field, Input, Select, Textarea } from "./ui"

const ABOUT = ["Using Ducq at my place", "My account", "Privacy and my data", "Something else"]
const WHAT = ["QR code", "Alerts", "Wrong time", "Sign in", "Looks broken", "Something else"]
export function MessageForm({ kind }: { kind: "contact" | "report" }) {
  const [sent, setSent] = useState(false), report = kind === "report"
  return <section aria-label={report ? "Your report" : "Your message"} className="rounded-panel bg-[color-mix(in_srgb,var(--color-brand-tint)_60%,var(--color-sunken))] p-5 sm:p-9 [&_:is(input,select,textarea)]:bg-surface">
    {sent ? <div role="status" className="py-8 text-center"><Duck pose="done" className="mx-auto w-40" /><h2 className="mt-4 text-2xl">{report ? "Thank you, we got your report" : "We got your message"}</h2><p className="mx-auto mt-2 max-w-sm text-soft">{report ? "If you left an email, we may write to you about it." : "We will answer by email."}</p><Button className="mt-6" variant="secondary" onClick={() => setSent(false)}>Write another</Button></div>
      : <ActionForm wide submit={report ? "Send report" : "Send message"} className="space-y-5" onDone={() => setSent(true)} action={(f) => attempt("send_message", { p_kind: kind, p_topic: f.get("topic"), p_message: f.get("message"), p_name: f.get("name"), p_email: f.get("email"), p_place: f.get("place"), p_client: deviceId() })}>
        {report ? <>
          <fieldset><legend className="mb-2 font-semibold">What happened?</legend><div className="flex flex-wrap gap-2">{WHAT.map((w) => <label key={w} className="flex min-h-11 cursor-pointer items-center rounded-full border border-line bg-surface px-4 font-semibold transition-colors has-checked:border-transparent has-checked:bg-pop has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-brand-ink"><input type="radio" name="topic" value={w} required className="sr-only" />{w}</label>)}</div></fieldset>
          <Field label="Where were you? (optional)"><Input name="place" maxLength={160} placeholder="Place or page, if you know it" /></Field>
          <Field label="What did you see?"><Textarea name="message" required minLength={3} maxLength={2000} rows={4} placeholder="For example: the code did not open" /></Field>
          <Field label="Email, if you want an answer"><Input name="email" type="email" maxLength={254} autoComplete="email" placeholder="name@example.com" /></Field>
        </> : <>
          <Field label="Your name"><Input name="name" required maxLength={80} autoComplete="name" /></Field>
          <Field label="Email"><Input name="email" type="email" required maxLength={254} autoComplete="email" placeholder="name@example.com" /></Field>
          <Field label="What is it about?"><Select name="topic" required defaultValue=""><option value="" disabled>Choose one</option>{ABOUT.map((a) => <option key={a}>{a}</option>)}</Select></Field>
          <Field label="Message"><Textarea name="message" required minLength={3} maxLength={2000} rows={5} placeholder="Tell us what you need" /></Field>
        </>}
      </ActionForm>}
    {!sent && <p className="mt-4 text-sm text-soft">{report ? "Please do not write passwords or medical details here." : "We use your email only to answer you."}</p>}
  </section>
}
