"use client"
import { Check as Tick, Circle, Eye, EyeOff, Search, X } from "lucide-react"
import Link from "next/link"
import { useEffect, useId, useState } from "react"
import { changePassword, registerOrganization, requestReset, resendConfirmation, signIn, signUp } from "@/app/actions/account"
import { Duck } from "@/components/brand"
import { PASSWORD_RULES } from "@/lib/password"
import { LOGIN_ROLES } from "@/lib/roles"
import { call } from "@/lib/supabase/client"
import { INDUSTRIES } from "@/lib/templates"
import type { Result } from "@/lib/types"
import { ActionButton, ActionForm } from "./client"
import { Field, Input, Notice, Select, Textarea, cn } from "./ui"

const link = "font-semibold text-brand-ink underline underline-offset-2 hover:text-brand-ink"
const query = (next?: string) => (next ? `?next=${encodeURIComponent(next)}` : "")
const zone = (form: FormData) => { form.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone); return form }

function PasswordInput({ label, name, placeholder, autoComplete, onValue }: { label: string; name: string; placeholder: string; autoComplete: string; onValue?: (v: string) => void }) {
  const [shown, setShown] = useState(false), id = useId()
  const Icon = shown ? EyeOff : Eye
  return (
    <div><label htmlFor={id} className="mb-1.5 block font-semibold">{label}</label>
      <div className="relative"><Input id={id} name={name} type={shown ? "text" : "password"} placeholder={placeholder} autoComplete={autoComplete} required maxLength={72} className="pr-12" onChange={(e) => onValue?.(e.target.value)} />
        <button type="button" aria-label={shown ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={shown} onClick={() => setShown(!shown)} className="absolute inset-y-0 right-0 grid w-11 place-items-center rounded-control text-soft transition-colors hover:text-ink"><Icon key={String(shown)} className="size-5 animate-enter" aria-hidden /></button></div></div>
  )
}
/** New password with its rules ticked off while typing, and a second field that must match. */
export function NewPassword({ className }: { className?: string }) {
  const [p, setP] = useState(""), [c, setC] = useState("")
  const mark = (ok: boolean, text: string) => <li key={text} className={cn("flex items-center gap-2 transition-colors", ok ? "text-good" : "text-soft")}>{ok ? <Tick className="size-4 animate-enter" aria-hidden /> : <Circle className="size-4 p-0.5" aria-hidden />}{text}<span className="sr-only">{ok ? ": done" : ": not yet"}</span></li>
  return (
    <div className={className}><div className="grid gap-4 sm:grid-cols-2">
      <PasswordInput label="Password" name="password" placeholder="Enter your password" autoComplete="new-password" onValue={setP} />
      <PasswordInput label="Confirm Password" name="confirm" placeholder="Confirm your password" autoComplete="new-password" onValue={setC} /></div>
      <ul className="mt-2.5 space-y-1 text-sm">{PASSWORD_RULES.map((r) => mark(r.ok(p), r.label))}{c && mark(p === c, "Both passwords match")}</ul></div>
  )
}
const Email = ({ label = "Email", fixed }: { label?: string; fixed?: string }) => <Field label={label}><Input name="email" type="email" autoComplete="email" placeholder="Enter your email address" required maxLength={254} defaultValue={fixed} readOnly={!!fixed} className={fixed ? "bg-sunken" : ""} /></Field>
const Names = () => <div className="grid gap-4 sm:grid-cols-2"><Field label="First Name"><Input name="first_name" autoComplete="given-name" placeholder="Enter your first name" required maxLength={60} /></Field><Field label="Last Name"><Input name="last_name" autoComplete="family-name" placeholder="Enter your last name" required maxLength={60} /></Field></div>

const PROBLEMS: Record<string, { tone: "bad" | "signal" | "good"; text: string }> = {
  link: { tone: "signal", text: "This link was already used or has expired. If you have confirmed your email, sign in below." },
  confirmed: { tone: "good", text: "Your email is confirmed. Sign in to continue." },
  reset: { tone: "signal", text: "This password link was already used, has expired, or was opened in another browser. Choose Forgot Password to get a new one, and open it in this browser." },
  expired: { tone: "signal", text: "Your session has ended. Sign in again to continue where you were." },
  suspended: { tone: "bad", text: "This account is suspended. Contact support to reactivate it." },
  out: { tone: "good", text: "You are signed out." },
}
export function LoginForm({ next, problem }: { next?: string; problem?: string }) {
  const p = problem ? PROBLEMS[problem] : undefined
  // The message belongs to this visit only, so refreshing the page or saving its address does not bring it back.
  useEffect(() => {
    const url = new URL(location.href)
    if (url.searchParams.has("problem")) { url.searchParams.delete("problem"); history.replaceState(null, "", url) }
  }, [])
  return (
    <>{p && <Notice tone={p.tone} role="status" className="mb-5">{p.text}</Notice>}
      <ActionForm action={signIn.bind(null, next)} submit="Sign In" wide>
        <Field label="Account Role" hint="Picks which page opens first. Your access comes from your account."><Select name="role" defaultValue="customer">{Object.entries(LOGIN_ROLES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
        <Email /><PasswordInput label="Password" name="password" placeholder="Enter your password" autoComplete="current-password" />
        <p className="text-right"><Link href="/forgot" className={link}>Forgot Password?</Link></p>
      </ActionForm>
      <p className="mt-6 border-t border-line pt-5">Don&apos;t have an account? <Link href={`/signup${query(next)}`} className={link}>Create Account</Link></p></>
  )
}

function Sent({ to, next }: { to: string; next: string }) {
  return <div role="status" className="animate-enter"><Duck pose="waiting" soon className="-mt-3 mb-2 w-36" /><h2 className="text-xl">Check your email</h2><p className="mt-2">We sent a link to <strong className="break-all">{to}</strong>. Open it in this browser to confirm your address and continue.</p>
    <p className="mt-2 text-soft">Nothing after a few minutes? Look in spam, or send it again.</p>
    <ActionButton variant="secondary" className="mt-5" action={() => resendConfirmation(next, to)}>Send again</ActionButton></div>
}

type Found = { id: string; name: string; industry: string }
/** Optional. Searches public organizations and stores only the one that was picked. */
function OrganizationPicker() {
  const [text, setText] = useState(""), [picked, setPicked] = useState<{ id: string; name: string } | null>(null)
  const [found, setFound] = useState<{ q: string; rows: Found[] }>({ q: "", rows: [] })
  const id = useId(), q = text.trim()
  useEffect(() => {
    if (q.length < 2) return
    const t = setTimeout(() => void call<Found[]>("public_organizations", { p_query: q }).then((rows) => setFound({ q, rows }), () => setFound({ q, rows: [] })), 250)
    return () => clearTimeout(t)
  }, [q])
  if (picked) return <div><p className="mb-1.5 font-semibold">Organization / Institution (Optional)</p><input type="hidden" name="organization_id" value={picked.id} />
    <div className="flex min-h-11 items-center justify-between gap-2 rounded-control border border-edge pl-3"><span className="truncate">{picked.name}</span><button type="button" aria-label={`Remove ${picked.name}`} onClick={() => setPicked(null)} className="grid size-11 place-items-center"><X className="size-4" aria-hidden /></button></div></div>
  return (
    <div><label htmlFor={id} className="mb-1.5 block font-semibold">Organization / Institution (Optional)</label>
      <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 size-5 text-soft" aria-hidden /><Input id={id} type="search" value={text} onChange={(e) => setText(e.target.value)} autoComplete="off" placeholder="Search for an organization" maxLength={80} className="pl-10" /></div>
      {q.length >= 2 && found.q === q && <ul aria-label="Matching organizations" className="mt-1 animate-enter overflow-hidden rounded-control border border-line bg-surface">
        {found.rows.map((o) => <li key={o.id}><button type="button" onClick={() => setPicked(o)} className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-2 text-left hover:bg-sunken/60"><span className="font-semibold">{o.name}</span><span className="text-sm text-soft">{INDUSTRIES[o.industry as keyof typeof INDUSTRIES] ?? "Other"}</span></button></li>)}
        {!found.rows.length && <li className="px-3 py-2.5 text-soft">No match. You can leave this empty.</li>}</ul>}
      <p className="mt-1.5 text-sm text-soft">You can use Ducq with any organization. This is only a shortcut.</p></div>
  )
}

export function SignupForm({ next, invited }: { next?: string; invited?: string }) {
  const [sent, setSent] = useState("")
  if (sent) return <Sent to={sent} next={next ?? "/customer"} />
  return <><ActionForm action={signUp.bind(null, next)} submit="Create Account" wide onDone={(r) => setSent(r.value ?? "")}><Names /><Email fixed={invited} /><NewPassword />{!invited && <OrganizationPicker />}</ActionForm>
    <p className="mt-6 border-t border-line pt-5">Already have an account? <Link href={`/login${query(next)}`} className={link}>Sign In</Link></p>
    {!invited && <p className="mt-2">Managing queues for a business or office? <Link href="/signup/organization" className={link}>Register Your Organization</Link></p>}</>
}

export const OrganizationFields = ({ countries }: { countries: (readonly [string, string])[] }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <Field label="Organization Name" className="sm:col-span-2"><Input name="organization" autoComplete="organization" placeholder="Enter the organization name" required minLength={2} maxLength={100} /></Field>
    <Field label="Industry Type"><Select name="industry" defaultValue="" required><option value="" disabled>Choose an industry</option>{Object.entries(INDUSTRIES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
    <Field label="Contact Number"><Input name="org_phone" type="tel" autoComplete="tel" placeholder="For example +63 2 8123 4567" required maxLength={30} /></Field>
    <Field label="Country" className="sm:col-span-2"><Select name="country" autoComplete="country" defaultValue="" required><option value="" disabled>Choose a country</option>{countries.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</Select></Field>
    <Field label="Organization Address" className="sm:col-span-2"><Textarea name="address" autoComplete="street-address" placeholder="Enter the organization address" required maxLength={300} rows={2} /></Field>
  </div>
)
export function OrganizationSignupForm({ countries }: { countries: (readonly [string, string])[] }) {
  const [sent, setSent] = useState("")
  if (sent) return <Sent to={sent} next="/onboarding" />
  const legend = "mb-3 text-lg font-bold"
  return <><ActionForm action={(f): Promise<Result> => registerOrganization(zone(f))} submit="Register Organization" wide className="space-y-6" onDone={(r) => setSent(r.value ?? "")}>
      <fieldset className="space-y-4"><legend className={legend}>Owner Information</legend><Names /><Email label="Work Email" /><NewPassword /></fieldset>
      <fieldset><legend className={legend}>Organization Information</legend><OrganizationFields countries={countries} /></fieldset></ActionForm>
    <p className="mt-6 border-t border-line pt-5">Already have an account? <Link href="/login" className={link}>Sign In</Link></p></>
}

export function ForgotForm() {
  const [sent, setSent] = useState("")
  return sent ? <Notice tone="good" role="status">If there is an account for {sent}, a link to set a new password is on its way. Open it in this browser.</Notice>
    : <><ActionForm action={requestReset} submit="Send reset link" wide onDone={(r) => setSent(r.value ?? "")}><Email /></ActionForm><p className="mt-6 border-t border-line pt-5"><Link href="/login" className={link}>Back to Sign In</Link></p></>
}
export const PasswordForm = ({ then }: { then?: string }) => <ActionForm action={changePassword.bind(null, then ?? null)} submit={then ? "Save new password" : "Change password"} reset wide={!!then}><NewPassword /></ActionForm>
