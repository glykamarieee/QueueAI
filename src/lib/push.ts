import { attempt, call } from "./supabase/client"
import type { Result } from "./types"

const KEY = process.env.NEXT_PUBLIC_VAPID_KEY
export const pushSupported = () => !!KEY && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window
/** iPhones and iPads allow alerts only after the app is added to the home screen. */
export const needsHomeScreen = () => /iPhone|iPad|iPod/.test(navigator.userAgent) && !("PushManager" in window)

const worker = () => Promise.race([navigator.serviceWorker.ready, new Promise<never>((_, no) => setTimeout(() => no(new Error("worker")), 8000))])
export const currentPush = async () => (pushSupported() ? (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null : null)

/** Registers this browser for alerts: for the signed-in person, or for one ticket. Ask for permission first. */
export async function turnOnPush(ticket?: string): Promise<Result> {
  try {
    const { pushManager } = await worker()
    const s = (await pushManager.getSubscription()) ?? (await pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: KEY }))
    const { keys } = s.toJSON()
    return await attempt("save_push", { p_endpoint: s.endpoint, p_p256dh: keys?.p256dh, p_auth: keys?.auth, p_ticket: ticket ?? null }, "Alerts are on")
  } catch { return { ok: false, error: "This browser could not turn on alerts. Keep the page open to hear your call." } }
}
export async function turnOffPush(): Promise<Result> {
  try {
    const s = await currentPush()
    if (s) { await call("drop_push", { p_endpoint: s.endpoint }); await s.unsubscribe() }
    return { ok: true, message: "Alerts are off on this device" }
  } catch { return { ok: false, error: "Alerts could not be turned off. Check your connection and try again." } }
}
