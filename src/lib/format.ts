import type { Estimate, Priority, TicketStatus } from "./types"

/** Short duration such as "4 min" or "1 h 20 min". */
export function duration(seconds: number | null | undefined): string {
  if (seconds == null || !Number.isFinite(seconds)) return "No data"
  if (seconds < 45) return "Under 1 min"
  const m = Math.round(seconds / 60)
  return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ""}`
}

export const people = (n: number) => `${n} ${n === 1 ? "person" : "people"}`

/** Shows a wait as a range, because it is an estimate. */
export function waitRange(e: Estimate): string {
  if (e.seconds < 60) return "Under 1 min"
  const low = Math.max(1, Math.round(e.low / 60)), high = Math.max(1, Math.round(e.high / 60))
  return low === high ? `About ${high} min` : `${low} to ${high} min`
}
export const waitBasis = (e: Estimate) => [
  e.basis === "learned" ? `Predicted from what ${e.sample} past visits here have taught Ducq.` : e.basis === "history" ? `Based on the last ${e.sample} visits.` : "Based on the typical visit length set by the branch, because there are too few past visits.",
  e.open_counters === 0 ? "No counter is open yet, so the wait may be longer." : "",
].filter(Boolean).join(" ")

export const time = (iso: string, timeZone?: string) => new Intl.DateTimeFormat("en", { hour: "numeric", minute: "2-digit", timeZone }).format(new Date(iso))
export const dateTime = (iso: string, timeZone?: string) =>
  new Intl.DateTimeFormat("en", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone }).format(new Date(iso))
/** The time on the clock when the turn should come, such as "2:35 to 2:50 PM". Null when no counter is open, because then nobody can know. */
export function turnTime(e: Estimate, asOf: string, timeZone?: string): string | null {
  if (e.open_counters === 0) return null
  const at = (s: number) => time(new Date(Date.parse(asOf) + s * 1000).toISOString(), timeZone), low = at(e.low), high = at(e.high)
  return low === high ? low : low.slice(-2) === high.slice(-2) ? `${low.slice(0, -3)} to ${high}` : `${low} to ${high}`
}
/** Calendar date in a timezone, as YYYY-MM-DD. */
export const dayIn = (timeZone: string, at = new Date()) => new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(at)
export const dayLabel = (day: string, options: Intl.DateTimeFormatOptions = { weekday: "short", month: "short", day: "numeric" }) =>
  new Intl.DateTimeFormat("en", { ...options, timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`))
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
export const hourLabel = (h: number) => `${h % 12 || 12} ${h < 12 ? "am" : "pm"}`
export const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]

export const STATUS: Record<TicketStatus, string> = { waiting: "Waiting", called: "Called", serving: "Being served", paused: "On hold", completed: "Completed", cancelled: "Cancelled", no_show: "Missed" }
export const PRIORITY: Record<Priority, string> = { standard: "Regular", priority: "Priority", appointment: "Appointment", urgent: "Urgent" }

/** One CSV cell. A leading = + - @ is neutralized so spreadsheets do not run it. */
export function csvCell(value: unknown): string {
  let s = value == null ? "" : String(value)
  if (typeof value === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\r\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}
export const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(",")).join("\r\n") + "\r\n"
