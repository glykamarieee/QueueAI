"use client"
import { useEffect, useState } from "react"
import { currentPush, needsHomeScreen, pushSupported, turnOffPush, turnOnPush } from "@/lib/push"
import { attempt, createClient } from "@/lib/supabase/client"
import type { Result } from "@/lib/types"
import { ActionButton } from "./client"
import { Badge, Panel } from "./ui"

type State = "checking" | "on" | "off" | "blocked" | "unsupported" | "iphone"
async function look(): Promise<State> {
  if (needsHomeScreen()) return "iphone"
  if (!pushSupported()) return "unsupported"
  if (Notification.permission === "denied") return "blocked"
  return Notification.permission === "granted" && (await currentPush()) ? "on" : "off"
}
const TEXT: Record<State, string> = {
  checking: "Checking this device.", on: "You get an alert here even when QueueAI is closed.", off: "Get an alert here even when QueueAI is closed.",
  blocked: "Alerts are blocked for this site. Allow them in your browser's site settings, then reload this page.",
  unsupported: "This browser cannot show alerts when QueueAI is closed. You still see everything under the bell.",
  iphone: "On iPhone, first add QueueAI to your home screen from the Share menu, then open it from there.",
}
/** Sends a test and waits for the result the alert service reported. */
async function test(): Promise<Result> {
  const r = await attempt("test_push", {})
  if (!r.ok) return r
  for (let i = 0; i < 12; i++) {
    await new Promise((ok) => setTimeout(ok, 1000))
    const { data } = await createClient().from("notifications").select("delivery").eq("id", r.value).maybeSingle()
    if (data?.delivery === "sent") return { ok: true, message: "Test sent. It should appear in a moment." }
    if (data?.delivery === "failed") return { ok: false, error: "The test could not reach this device. Turn alerts off and on again." }
  }
  return { ok: false, error: "No answer from the alert service yet. Try again in a minute." }
}
export function DeviceAlerts() {
  const [state, setState] = useState<State>("checking")
  const check = () => { void look().then(setState, () => setState("unsupported")) }
  useEffect(check, [])
  return (
    <Panel><div className="flex flex-wrap items-center gap-3"><h2 className="text-xl">Alerts on this device</h2>{state === "on" && <Badge tone="good">On</Badge>}</div>
      <p className="mb-4 mt-2 text-soft" role="status">{TEXT[state]}</p>
      <div className="flex flex-wrap gap-2">
        {state === "off" && <ActionButton onDone={check} action={async () => {
          if ((await Notification.requestPermission()) !== "granted") { check(); return { ok: false, error: "The browser did not allow alerts." } }
          return turnOnPush()
        }}>Turn on alerts</ActionButton>}
        {state === "on" && <><ActionButton action={test} variant="secondary">Send a test alert</ActionButton><ActionButton action={turnOffPush} onDone={check} variant="quiet">Turn off</ActionButton></>}
      </div></Panel>
  )
}
