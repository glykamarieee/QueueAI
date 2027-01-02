/** Remembers the open ticket on this device, so the app can lead back to it without an account. */
const KEY = "open-ticket", DAY = 86_400_000
export type OpenTicket = { token: string; label: string; place: string; at: number }
export function keepTicket(t: Omit<OpenTicket, "at">, active: boolean) {
  try {
    if (active) localStorage.setItem(KEY, JSON.stringify({ ...t, at: Date.now() }))
    else if (parseTicket(localStorage.getItem(KEY))?.token === t.token) localStorage.removeItem(KEY)
  } catch { /* private mode: the ticket is not remembered */ }
}
export const readTicket = () => { try { return localStorage.getItem(KEY) } catch { return null } }
/** Null for anything older than a day or not written by us. */
export function parseTicket(text: string | null, now?: number): OpenTicket | null {
  if (!text) return null // before the clock is read, so the page can be built ahead of time
  try {
    const t = JSON.parse(text) as OpenTicket | null
    return t && /^[0-9a-f]{32}$/.test(t.token) && typeof t.label === "string" && typeof t.place === "string" && (now ?? Date.now()) - t.at < DAY ? t : null
  } catch { return null }
}
