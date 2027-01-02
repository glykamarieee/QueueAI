import "server-only"
import { notFound, redirect } from "next/navigation"
import { cookies } from "next/headers"
import { cache } from "react"
import { canOpen, workspacePath, type Access, type Section } from "./roles"
import { createClient } from "./supabase/server"
import type { Organization } from "./types"

export const getUser = cache(async () => {
  const supabase = await createClient()
  const { data } = await supabase.auth.getClaims()
  return data ? { id: data.claims.sub, email: String(data.claims.email ?? "") } : null
})
export type Profile = { first_name: string | null; last_name: string | null; full_name: string | null; phone: string | null; country: string | null; status: "active" | "suspended"; notify_in_app: boolean; notify_near: boolean; notify_appointments: boolean; home_organization_id: string | null; welcome: "done" | "skipped" | null }
export const getProfile = cache(async (): Promise<Profile | null> => {
  const user = await getUser()
  if (!user) return null
  const { data, error } = await (await createClient()).from("profiles").select("first_name, last_name, full_name, phone, country, status, notify_in_app, notify_near, notify_appointments, home_organization_id, welcome").eq("id", user.id).maybeSingle()
  if (error) throw new Error(error.message)
  return data
})
/** Signed in with an active account. A suspended account is stopped here even if its session is still valid. */
export async function requireUser(next: string) {
  const user = (await getUser()) ?? redirect(`/login?next=${encodeURIComponent(next)}`)
  if ((await getProfile())?.status !== "active") redirect("/login?problem=suspended")
  return user
}

/** True until this person has finished or skipped the welcome. If saving it failed, the cookie set by the welcome
 *  still remembers for this session, and the answer is saved now instead. */
export async function needsWelcome() {
  const [user, profile, jar] = await Promise.all([getUser(), getProfile(), cookies()])
  if (!user || !profile || profile.welcome) return false
  const [id, how] = jar.get("welcome")?.value.split(".") ?? []
  if (id !== user.id || (how !== "done" && how !== "skipped")) return true
  await (await createClient()).from("profiles").update({ welcome: how }).eq("id", user.id)
  return false
}

export type Membership = Access & { organization: Organization; branch: { name: string } | null }
/** Read from the database on every request. Nothing about roles is taken from the browser. */
export const getMemberships = cache(async (): Promise<Membership[]> => {
  const user = await getUser()
  if (!user) return []
  const supabase = await createClient()
  const { data, error } = await supabase.from("organization_memberships").select("role, branch_id, withheld, organization:organizations(*), branch:branches(name)").eq("user_id", user.id).order("created_at")
  if (error) throw new Error(error.message)
  // A suspended account keeps its row but may no longer read the organization.
  return (data as unknown as Membership[]).filter((m) => m.organization)
})
export const isPlatformAdmin = cache(async () => (await getUser()) !== null && (await (await createClient()).rpc("am_platform_admin")).data === true)

/** Opens a workspace. People outside the organization get "not found", so they learn nothing about it. */
export async function requireMember(slug: string, path = ""): Promise<Membership> {
  await requireUser(`/o/${slug}${path}`)
  return (await getMemberships()).find((m) => m.organization.slug === slug) ?? notFound()
}
/** Opens one section of a workspace. A role that may not see it goes to its own start page. */
export async function requireSection(slug: string, section: Section): Promise<Membership> {
  const m = await requireMember(slug, `/${section}`)
  if (!canOpen(m, section)) redirect(workspacePath(slug, m))
  return m
}
export async function requirePlatformAdmin() {
  await requireUser("/platform")
  if (!(await isPlatformAdmin())) notFound()
}
