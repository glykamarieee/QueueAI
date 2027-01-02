"use server"
import { headers } from "next/headers"
import { redirect } from "next/navigation"
import { refresh } from "next/cache"
import { z } from "zod"
import { isCountry } from "@/lib/countries"
import { explain } from "@/lib/errors"
import { passwordProblem } from "@/lib/password"
import { LOGIN_ROLES, safePath } from "@/lib/roles"
import { createClient } from "@/lib/supabase/server"
import { INDUSTRIES } from "@/lib/templates"
import type { Result } from "@/lib/types"

const email = z.email("Enter a valid email address.").max(254)
const text = (message: string, max: number) => z.string({ error: message }).trim().min(1, message).max(max, `Use at most ${max} characters.`)
const password = z.string({ error: "Enter a password." }).superRefine((p, c) => { const problem = passwordProblem(p); if (problem) c.addIssue({ code: "custom", message: problem }) })
const phone = z.string().trim().regex(/^[+\d][\d\s().-]{4,28}$/, "Enter a valid contact number.")
const person = z.object({ first_name: text("Enter your first name.", 60), last_name: text("Enter your last name.", 60), email, password, confirm: z.string() })
const organization = z.object({
  organization: text("Enter the organization name.", 100).refine((s) => s.length >= 2, "Enter the full organization name."),
  industry: z.enum(Object.keys(INDUSTRIES) as [keyof typeof INDUSTRIES], "Choose an industry type."), org_phone: phone,
  country: z.string().refine(isCountry, "Choose a country."), address: text("Enter the organization address.", 300), timezone: z.string().max(60),
})
type Person = z.infer<typeof person>
const same = <T extends Person>(v: T, c: z.core.$RefinementCtx<T>) => { if (v.password !== v.confirm) c.addIssue({ code: "custom", path: ["confirm"], message: "The two passwords are not the same." }) }
const bad = (e: z.ZodError): Result => ({ ok: false, error: e.issues[0].message, field: e.issues[0].path[0]?.toString() })

/** Supabase only accepts email links to the first address until ducq.vercel.app is on its list, so links pass through it. See auth/callback. */
const callback = async (next: string) => { const o = await origin(), moved = o === "https://ducq.vercel.app"; return `${moved ? "https://queueai-app.vercel.app" : o}/auth/callback?next=${encodeURIComponent(next)}${moved ? "&at=ducq" : ""}` }
async function origin() {
  if (process.env.NEXT_PUBLIC_SITE_URL) return process.env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, "")
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  return `${h.get("x-forwarded-proto") ?? (host?.startsWith("localhost") ? "http" : "https")}://${host}`
}
function authError(code?: string): string {
  if (code === "invalid_credentials") return "The email or password is not correct."
  if (code === "email_not_confirmed") return "Confirm your email first. Check your inbox for the link."
  if (code === "user_already_exists" || code === "email_exists") return "There is already an account with this email. Sign in instead."
  if (code === "weak_password") return "Choose a stronger password."
  if (code === "email_address_not_authorized") return "We could not send an email to this address. Contact support."
  if (code === "user_banned") return explain({ message: "ACCOUNT_SUSPENDED" })
  if (code === "session_not_found" || code === "session_expired") return "Your session has ended. Sign in again."
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Too many attempts. Wait a few minutes, then try again."
  return "This did not work. Try again in a moment."
}

/** The chosen role only decides which page opens first. /start checks it against the real roles. */
export async function signIn(next: string | undefined, form: FormData): Promise<Result> {
  const v = z.object({ email, password: z.string().min(1, "Enter your password."), role: z.enum(Object.keys(LOGIN_ROLES) as [keyof typeof LOGIN_ROLES], "Choose an account role.") }).safeParse(Object.fromEntries(form))
  if (!v.success) return bad(v.error)
  const db = await createClient()
  const { data, error } = await db.auth.signInWithPassword({ email: v.data.email, password: v.data.password })
  if (error) return { ok: false, error: authError(error.code) }
  const { data: profile, error: failed } = await db.from("profiles").select("status").eq("id", data.user.id).maybeSingle()
  if (failed || profile?.status !== "active") {
    await db.auth.signOut({ scope: "local" })
    return { ok: false, error: failed ? authError() : explain({ message: "ACCOUNT_SUSPENDED" }) }
  }
  redirect(next ? safePath(next, "/start") : `/start?as=${v.data.role}`)
}

async function register(v: Person, next: string, extra: object): Promise<Result> {
  const { data, error } = await (await createClient()).auth.signUp({ email: v.email, password: v.password,
    options: { data: { first_name: v.first_name, last_name: v.last_name, ...extra }, emailRedirectTo: await callback(next) } })
  if (error) return { ok: false, error: authError(error.code), field: /exists|email/.test(error.code ?? "") ? "email" : undefined }
  // For an address that is taken, Supabase replies with a user that has no identities.
  if (data.user && !data.user.identities?.length) return { ok: false, error: authError("user_already_exists"), field: "email" }
  if (data.session) redirect(next)
  return { ok: true, value: v.email }
}
export async function signUp(next: string | undefined, form: FormData): Promise<Result> {
  const v = person.superRefine(same).safeParse(Object.fromEntries(form))
  if (!v.success) return bad(v.error)
  const home = z.uuid().safeParse(form.get("organization_id"))
  return register(v.data, safePath(next, "/customer"), home.success ? { organization_id: home.data } : {})
}
const details = (v: z.infer<typeof organization>) => ({ name: v.organization, industry: v.industry, phone: v.org_phone, country: v.country, address: v.address, timezone: v.timezone || "UTC" })
/** The organization details wait in the database until the email is confirmed, then /onboarding creates everything at once. */
export async function registerOrganization(form: FormData): Promise<Result> {
  const v = person.extend(organization.shape).superRefine(same).safeParse(Object.fromEntries(form))
  if (!v.success) return bad(v.error)
  const { data: open } = await (await createClient()).from("platform_settings").select("organization_signup").single()
  if (open?.organization_signup === false) return { ok: false, error: explain({ message: "SIGNUP_CLOSED" }) }
  return register(v.data, "/onboarding", { organization: details(v.data) })
}

const services = z.array(z.object({ name: text("Enter a name for every service.", 80), prefix: z.string().trim().toUpperCase().regex(/^[A-Z0-9]{1,4}$/, "Each ticket prefix needs 1 to 4 letters or numbers."),
  minutes: z.coerce.number("Enter the minutes per visit.").min(0.5, "Enter the minutes per visit.").max(480, "A visit can be at most 480 minutes."), appointments: z.boolean().optional() }))
  .min(1, "Add at least one service.").max(20).refine((l) => new Set(l.map((s) => s.prefix)).size === l.length, "Give every service its own ticket prefix.")
/** Creates the workspace. With `pending`, uses the details saved at registration. */
export async function createWorkspace(pending: boolean, form: FormData): Promise<Result> {
  let list: unknown
  try { list = JSON.parse(String(form.get("services"))) } catch { return { ok: false, error: explain({ message: "INVALID_INPUT" }) } }
  const s = services.safeParse(list)
  if (!s.success) return bad(s.error)
  const db = await createClient()
  let reply
  if (pending) reply = await db.rpc("complete_registration", { p_services: s.data })
  else {
    const v = organization.safeParse(Object.fromEntries(form))
    if (!v.success) return bad(v.error)
    const d = details(v.data)
    reply = await db.rpc("create_organization", { p_name: d.name, p_industry: d.industry, p_timezone: d.timezone, p_branch: "Main branch", p_services: s.data, p_phone: d.phone, p_country: d.country, p_address: d.address })
  }
  if (reply.error) return { ok: false, error: explain(reply.error) }
  redirect(reply.data ? `/welcome?next=${encodeURIComponent(`/o/${reply.data}/dashboard?welcome=1`)}` : "/start")
}

export async function acceptInvitation(token: string): Promise<Result> {
  const { data, error } = await (await createClient()).rpc("accept_invitation", { p_token: token })
  if (error) return { ok: false, error: explain(error) }
  redirect(`/welcome?next=${encodeURIComponent(`/o/${data}`)}`)
}

export async function signOut() {
  await (await createClient()).auth.signOut()
  redirect("/login?problem=out")
}
/** Signs out and returns to the same invitation, to continue with another account. */
export async function switchAccount(next: string) {
  await (await createClient()).auth.signOut({ scope: "local" })
  redirect(safePath(next, "/login"))
}

export async function requestReset(form: FormData): Promise<Result> {
  const v = email.safeParse(form.get("email"))
  if (!v.success) return { ...bad(v.error), field: "email" } as Result
  const { error } = await (await createClient()).auth.resetPasswordForEmail(v.data, { redirectTo: await callback("/reset") })
  if (error?.code?.includes("rate_limit")) return { ok: false, error: authError(error.code) }
  return { ok: true, value: v.data } // the same reply whether or not the account exists
}
export async function resendConfirmation(next: string, address: string): Promise<Result> {
  const v = email.safeParse(address)
  if (!v.success) return bad(v.error)
  const { error } = await (await createClient()).auth.resend({ type: "signup", email: v.data, options: { emailRedirectTo: await callback(safePath(next, "/start")) } })
  return error?.code?.includes("rate_limit") ? { ok: false, error: authError(error.code) } : { ok: true, message: "Link sent again" }
}

export async function changePassword(then: string | null, form: FormData): Promise<Result> {
  const v = z.object({ password, confirm: z.string() }).refine((x) => x.password === x.confirm, { path: ["confirm"], message: "The two passwords are not the same." }).safeParse(Object.fromEntries(form))
  if (!v.success) return bad(v.error)
  const db = await createClient()
  const { error } = await db.auth.updateUser({ password: v.data.password })
  if (error) return { ok: false, error: error.code === "same_password" ? "Choose a password you are not using now." : authError(error.code), field: "password" }
  await db.auth.signOut({ scope: "others" }) // anyone else using the old password is signed out
  if (then) redirect(safePath(then, "/start"))
  return { ok: true, message: "Password changed" }
}

export async function saveProfile(form: FormData): Promise<Result> {
  const v = z.object({ first_name: person.shape.first_name, last_name: person.shape.last_name, phone: z.union([z.literal(""), phone]), country: z.string().refine((c) => !c || isCountry(c), "Choose a country.") }).safeParse(Object.fromEntries(form))
  if (!v.success) return bad(v.error)
  const db = await createClient()
  const { data } = await db.auth.getClaims()
  if (!data) return { ok: false, error: explain({ message: "NOT_SIGNED_IN" }) }
  const { first_name, last_name } = v.data
  const { error } = await db.from("profiles").update({ first_name, last_name, full_name: `${first_name} ${last_name}`, phone: v.data.phone || null, country: v.data.country || null, notify_in_app: form.has("notify_in_app"), notify_near: form.has("notify_near"), notify_appointments: form.has("notify_appointments") }).eq("id", data.claims.sub)
  if (error) return { ok: false, error: explain(error) }
  refresh()
  return { ok: true, message: "Changes saved" }
}

export async function deleteAccount(form: FormData): Promise<Result> {
  if (form.get("confirm") !== "DELETE") return { ok: false, error: "Type DELETE to confirm.", field: "confirm" }
  const db = await createClient()
  const { data } = await db.auth.getClaims()
  // Files first: once the account is gone nobody could remove them.
  const { data: files } = await db.from("customer_documents").select("path").eq("customer_id", data?.claims.sub ?? "")
  if (files?.length) {
    const { error } = await db.storage.from("priority-proofs").remove(files.map((f) => f.path))
    if (error) return { ok: false, error: "Your proof documents could not be removed, so nothing was deleted. Try again." }
  }
  const { error } = await db.rpc("delete_my_account")
  if (error) return { ok: false, error: explain(error) }
  await db.auth.signOut({ scope: "local" })
  redirect("/")
}
