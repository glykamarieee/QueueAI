import "server-only"
import type { Membership } from "./auth"
import { createClient } from "./supabase/server"
import type { Branch, Counter, Service } from "./types"

/** Unwraps a Supabase reply. Database errors go to the error page. */
export function must<T>({ data, error }: { data: unknown; error: { message: string } | null }): T {
  if (error) throw new Error(error.message)
  return data as T
}

/** Branches this member may work with, plus their services and counters. */
export async function getSetup(m: Membership) {
  const db = await createClient()
  const org = m.organization.id
  const [branches, services, counters] = await Promise.all([
    db.from("branches").select("*").eq("organization_id", org).order("name"),
    db.from("services").select("*").eq("organization_id", org).order("name"),
    db.from("counters").select("*, counter_services(service_id), counter_staff(user_id)").eq("organization_id", org).order("name"),
  ])
  const mine = <T,>(rows: T[], id: (r: T) => string) => rows.filter((r) => !m.branch_id || id(r) === m.branch_id)
  return {
    branches: mine(must<Branch[]>(branches), (b) => b.id),
    services: mine(must<Service[]>(services), (s) => s.branch_id),
    counters: mine(must<Counter[]>(counters), (c) => c.branch_id),
  }
}
/** Runs a query and measures how long the database took, in milliseconds. */
export async function timed<T>(run: () => PromiseLike<T>): Promise<[T, number]> {
  const start = performance.now(), value = await run()
  return [value, Math.round(performance.now() - start)]
}
