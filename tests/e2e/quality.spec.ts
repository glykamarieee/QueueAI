import { expect, test, type Page } from "@playwright/test"
import { join, rpc, ticket } from "../db/helpers"
import { admin, credentials, login, loginAs, member, org, user } from "./helpers"

// With a service worker, requests can slip past page.route unseen, and a simulated outage then does nothing.
// The worker itself is tested in journey.spec.ts.
test.use({ serviceWorkers: "block" })

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const missing = (page: Page) => page.getByRole("heading", { name: "We could not find that" })

test("joining survives a lost connection and a lost reply without making two tickets", async ({ page }) => {
  const o = await org()
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByLabel("Your name (optional)").fill("Ana")
  await page.route("**/rpc/join_queue", (r) => r.abort())
  await button(page, "Get my ticket").click()
  await expect(page.getByText("No connection to the server. Check your internet and try again.")).toBeVisible()
  await expect(page.getByLabel("Your name (optional)")).toHaveValue("Ana")
  expect(await admin("select 1 from tickets where organization_id = $1", [o.id])).toHaveLength(0)
  // Now the server makes the ticket, but the reply never arrives.
  await page.unroute("**/rpc/join_queue")
  await page.route("**/rpc/join_queue", async (r) => { await r.fetch(); await r.abort() })
  await button(page, "Get my ticket").click()
  await expect.poll(async () => (await admin("select 1 from tickets where organization_id = $1", [o.id])).length).toBe(1)
  await expect(button(page, "Get my ticket")).toBeEnabled()
  await page.unroute("**/rpc/join_queue")
  await button(page, "Get my ticket").click()
  await expect(page).toHaveURL(/\/t\//)
  expect(await admin("select label, customer_name from tickets where organization_id = $1", [o.id])).toEqual([{ label: "G-001", customer_name: "Ana" }])
})

test("a ticket page says when it is out of date and recovers by itself", async ({ page }) => {
  test.setTimeout(90_000)
  const o = await org(), first = await join(o.service.join_code), { token } = await join(o.service.join_code)
  await page.goto(`/t/${token}`)
  await expect(page.getByText("1 person ahead of you")).toBeVisible()
  await page.route("**/rpc/ticket_public", (r) => r.abort())
  await expect(page.getByText("Live updates stopped. Your place is safe. Reconnecting.")).toBeVisible({ timeout: 20_000 })
  await admin("update tickets set status = 'cancelled' where access_token = $1", [first.token])
  await page.unroute("**/rpc/ticket_public")
  await expect(page.getByText("You are next")).toBeVisible({ timeout: 40_000 })
  await expect(page.getByText("Live updates stopped.")).toHaveCount(0)
})

test("requests that never get an answer are given up, on a live page and on a button", async ({ page }) => {
  test.setTimeout(90_000)
  const o = await org(), { token } = await join(o.service.join_code)
  await page.goto(`/t/${token}`)
  await expect(page.getByText("You are next")).toBeVisible()
  await page.route("**/rpc/ticket_public", () => {}) // no answer at all
  await expect(page.getByText("Live updates stopped. Your place is safe. Reconnecting.")).toBeVisible({ timeout: 25_000 })
  await page.unroute("**/rpc/ticket_public")
  await expect(page.getByText("Live updates stopped.")).toHaveCount(0, { timeout: 40_000 })
  await page.route("**/rpc/cancel_ticket", () => {})
  await button(page, "Cancel ticket").click()
  await page.getByRole("dialog").getByRole("button", { name: "Cancel ticket" }).click()
  await expect(page.getByText("No connection to the server.").first()).toBeVisible({ timeout: 20_000 })
})

test("a companion follows a shared ticket link, with a sound and page title when it is called", async ({ page }) => {
  const o = await org(), staff = await member(o.id, "staff"), { token } = await join(o.service.join_code, { p_name: "Private Name" })
  await page.addInitScript(() => {
    const w = Object.assign(window, { tones: 0 }), make = AudioContext.prototype.createOscillator
    AudioContext.prototype.createOscillator = function () { w.tones++; return make.call(this) }
  })
  await page.context().grantPermissions(["notifications"])
  await page.goto(`/t/${token}`)
  await expect(page).toHaveTitle("0 ahead: G-001")
  await button(page, "Turn on sound and alert").click()
  const tones = () => page.evaluate(() => (window as unknown as { tones: number }).tones)
  await expect.poll(tones).toBe(2)
  await rpc(staff, "open_counter", { p_counter: o.counters[0] }); await rpc(staff, "call_next", { p_counter: o.counters[0] })
  await expect(page).toHaveTitle("Your turn: G-001")
  await expect.poll(tones).toBe(4)
  expect(await page.content()).not.toContain("Private Name")
})

test("staff are told when an action fails, and when their session has ended", async ({ page, context }) => {
  const o = await org(), staff = await member(o.id, "staff", o.branch.id), { token } = await join(o.service.join_code)
  await login(page, await credentials(staff), "Staff"); await expect(page).toHaveURL(/counter/)
  await button(page, "Counter 1").click()
  await page.route("**/rpc/call_next", (r) => r.abort())
  await button(page, "Call next customer").click()
  await expect(page.getByText("No connection to the server. Check your internet and try again.")).toBeVisible()
  expect((await ticket(token)).status).toBe("waiting")
  await page.unroute("**/rpc/call_next")
  await context.clearCookies()
  await button(page, "Call next customer").click()
  await expect(page.getByText("Your session has ended. Sign in again to continue.")).toBeVisible()
  expect((await ticket(token)).status).toBe("waiting")
})

test("old, made-up and hostile addresses show a clear page", async ({ page }) => {
  test.setTimeout(90_000)
  const bad: string[] = []
  // React reports 419 when the server decides a page does not exist. The visitor sees the right page.
  page.on("pageerror", (e) => { if (!e.message.includes("#419")) bad.push(e.message) })
  for (const p of ["/j/000000000000", "/t/none", "/b/%27%20or%201%3D1--", "/kiosk/none", "/display/none", "/b/%3Cscript%3Ealert(1)%3C%2Fscript%3E", "/nope"]) { await page.goto(p); await expect(missing(page), p).toBeVisible() }
  await page.goto("/explore?q=%3Cimg%20src%3Dx%20onerror%3Dalert(1)%3E&type=nonsense")
  await expect(page.getByText("No places match")).toBeVisible()
  await page.goto("/invite/none"); await expect(page.getByRole("heading", { name: "This invitation no longer works" })).toBeVisible()
  // A sign-in link must never send people to another site.
  const cora = await user("Cora")
  for (const next of ["https://example.com", "//example.com", "/\\example.com"]) {
    await page.context().clearCookies()
    await loginAs(page, cora, undefined, `/login?next=${encodeURIComponent(next)}`)
    await expect(page).toHaveURL(/^http:\/\/localhost:3100\/(?!login)/)
  }
  expect(bad).toEqual([])
})

test("everything works from the keyboard, with a visible focus", async ({ page }) => {
  const o = await org()
  await page.goto("/login")
  const focus = () => page.evaluate(() => { const e = document.activeElement as HTMLElement, s = getComputedStyle(e); return { tag: e.tagName, text: (e.getAttribute("aria-label") ?? e.textContent ?? "").trim(), seen: (s.outlineStyle !== "none" && parseFloat(s.outlineWidth) >= 2) || s.boxShadow !== "none" } })
  await page.keyboard.press("Tab")
  expect((await focus()).text).toBe("Skip to content")
  for (let i = 0; i < 9; i++) { const f = await focus(); if (f.tag !== "BODY") expect(f.seen, `${f.tag} ${f.text}`).toBe(true); await page.keyboard.press("Tab") }
  await page.getByLabel("Account Role").selectOption({ label: "Organization Admin" })
  await page.getByLabel("Email").fill(await credentials(o.owner))
  await page.getByLabel("Password", { exact: true }).fill("Test-pass-123"); await page.keyboard.press("Enter")
  await expect(page).toHaveURL(/dashboard/)
  await button(page, "Menu").focus(); await page.keyboard.press("Enter")
  await expect(button(page, "Menu")).toHaveAttribute("aria-expanded", "true")
  await page.keyboard.press("Escape")
  await expect(button(page, "Menu")).toHaveAttribute("aria-expanded", "false"); await expect(button(page, "Menu")).toBeFocused()
  await page.goto(`/o/${o.slug}/settings`)
  await button(page, "Edit General").focus(); await page.keyboard.press("Enter")
  await expect(page.getByRole("dialog")).toBeVisible()
  for (let i = 0; i < 25; i++) { await page.keyboard.press("Tab"); expect(await page.evaluate(() => document.activeElement === document.body || !!document.activeElement?.closest("dialog"))).toBe(true) }
  await page.keyboard.press("Escape")
  await expect(page.getByRole("dialog")).toHaveCount(0); await expect(button(page, "Edit General")).toBeFocused()
})

test("no dead links, unnamed buttons or browser errors for an owner", async ({ page }) => {
  test.setTimeout(240_000)
  const o = await org(), { token } = await join(o.service.join_code, { p_source: "web" }, o.owner), errors: string[] = []
  page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("/realtime/v1/websocket")) errors.push(`${page.url()}: ${m.text()}`) })
  page.on("pageerror", (e) => errors.push(`${page.url()}: ${e.message}`))
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  const todo = ["/", "/customer", `/t/${token}`, `/b/${o.branch.join_code}`, `/o/${o.slug}/dashboard`], seen = new Set<string>()
  while (todo.length) {
    const path = todo.shift()!
    if (seen.has(path)) continue
    seen.add(path)
    if (path.endsWith(".apk")) { expect((await page.request.get(path)).status(), path).toBe(200); continue } // a file to download, not a page
    await page.goto(path)
    await expect(page.getByRole("heading", { level: 1 }).first(), path).toBeVisible()
    await expect(missing(page), path).toHaveCount(0)
    const found = await page.evaluate(() => ({
      links: [...document.querySelectorAll("a")].map((a) => a.getAttribute("href") ?? "EMPTY"),
      unnamed: [...document.querySelectorAll("button, a")].filter((b) => !(b.textContent?.trim() || b.getAttribute("aria-label"))).map((b) => b.outerHTML.slice(0, 120)),
    }))
    expect(found.unnamed, path).toEqual([])
    for (const l of found.links) {
      expect(l, path).not.toMatch(/^(EMPTY|#|javascript:.*)$/)
      // Other test workspaces also appear in the public list, so only this one is followed.
      const u = new URL(l, page.url()), own = u.pathname.startsWith("/b/") ? u.pathname.endsWith(o.branch.join_code) : true
      if (u.host === "localhost:3100" && own && !/export|\/proof/.test(u.pathname)) todo.push(u.pathname + u.search)
    }
  }
  expect(seen.size).toBeGreaterThan(20)
  expect(errors).toEqual([])
})

test("reports can only be downloaded by people allowed to see them", async ({ page }) => {
  const o = await org(), other = await org(), path = `/o/${o.slug}/reports/export`
  const tries: [string, string | undefined, boolean][] = [[o.owner, "Organization Admin", true], [await member(o.id, "staff"), "Staff", false], [other.owner, "Organization Admin", false], [await user("Cora"), undefined, false]]
  const isFile = async (p: string) => /csv|spreadsheet/.test((await page.request.get(p)).headers()["content-type"] ?? "")
  for (const format of ["", "?format=xlsx"]) expect(await isFile(path + format), "signed out").toBe(false)
  for (const [id, role, allowed] of tries) {
    await page.context().clearCookies()
    await loginAs(page, id, role); await expect(page).not.toHaveURL(/login/)
    for (const format of ["", "?format=xlsx"]) expect(await isFile(path + format), role).toBe(allowed)
  }
})
