import { generateRequestDetails } from "web-push"
import { isPushService } from "@/lib/push-host"
import { createClient } from "@/lib/supabase/server"

type Message = { id: number; endpoint: string; p256dh: string; auth: string; title: string; body: string; path: string }

/** Sends the alerts that are waiting. It takes no input, so a caller can only make due alerts leave sooner. */
export async function POST() {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_KEY, privateKey = process.env.VAPID_PRIVATE_KEY, key = process.env.PUSH_KEY
  const db = await createClient()
  if (!(await db.auth.getClaims()).data) return new Response(null, { status: 401 })
  if (!publicKey || !privateKey || !key) return Response.json({ sent: 0 })
  // Only the local test stack may use a stand-in for the push services.
  const test = process.env.NEXT_PUBLIC_SUPABASE_URL?.startsWith("http://localhost") ? process.env.PUSH_TEST_ORIGIN : undefined
  const vapidDetails = { subject: "https://queueai-app.vercel.app", publicKey, privateKey }
  let sent = 0
  for (let round = 0; round < 5; round++) {
    const { data, error } = await db.rpc("take_push", { p_key: key })
    if (error) { console.error("Alerts could not be read:", error.message); return new Response(null, { status: 500 }) }
    const batch = data as Message[]
    if (!batch.length) break
    await Promise.all(batch.map(async (m) => {
      let result = "gone"
      if (isPushService(m.endpoint, test)) try {
        const r = generateRequestDetails({ endpoint: m.endpoint, keys: { p256dh: m.p256dh, auth: m.auth } }, JSON.stringify({ title: m.title, body: m.body, path: m.path }), { vapidDetails, TTL: 600, urgency: "high" })
        const { ok, status } = await fetch(r.endpoint, { method: "POST", headers: r.headers as Record<string, string>, body: new Uint8Array(r.body!), redirect: "error", signal: AbortSignal.timeout(8000) })
        if (ok) { result = "sent"; sent++ }
        else {
          result = status === 404 || status === 410 ? "gone" : status === 429 || status >= 500 ? "retry" : "refused"
          if (result === "refused") console.error("An alert service refused the site's key or message:", status)
        }
      } catch { result = "retry" }
      await db.rpc("finish_push", { p_key: key, p_id: m.id, p_result: result })
    }))
  }
  return Response.json({ sent })
}
