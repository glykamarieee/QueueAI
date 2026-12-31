import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { admin, loginAs, member, org } from "./helpers"

const accessible = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
/** Anything the browser blocks or reports as an error on the page. The local stack has no live-update server, so that one is expected. */
const problems = (page: Page) => { const list: string[] = []; page.on("console", (m) => { if (m.type() === "error" && !m.text().includes("/realtime/v1/websocket")) list.push(m.text()) }); page.on("pageerror", (e) => list.push(e.message)); return list }

test("a customer joins, staff serve them, the screen calls them, and they leave feedback", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const o = await org(), staff = await member(o.id, "staff", o.branch.id), seen = problems(page)
  await page.context().grantPermissions(["notifications"], { origin: baseURL })
  // Records each pop-up the app asks for and whether the browser accepted it.
  await page.addInitScript(() => {
    const sent: string[] = [], show = ServiceWorkerRegistration.prototype.showNotification
    Object.assign(window, { sent })
    ServiceWorkerRegistration.prototype.showNotification = function (...a) { return show.apply(this, a).then(() => { sent.push(a[0]) }, (e) => { sent.push(`refused: ${e}`); throw e }) }
  })
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByLabel("Your name (optional)").fill("Secret Name")
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await expect(page).toHaveURL(/\/t\//)
  await expect(page.getByText("You are next")).toBeVisible()
  const label = (await page.getByRole("heading", { level: 1 }).textContent())!.replace("Your ticket ", "")
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await accessible(page)

  const [desk, screen] = await Promise.all([browser.newContext({ baseURL }).then((c) => c.newPage()), browser.newContext({ baseURL }).then((c) => c.newPage())]), errors = [...[desk, screen].map(problems)]
  await screen.addInitScript(() => { const said: string[] = []; Object.assign(window, { said }); speechSynthesis.speak = (u) => { said.push(u.text) } })
  await screen.goto(`/display/${o.branch.join_code}`)
  await screen.getByRole("button", { name: "Turn on voice" }).click()
  await loginAs(desk, staff, "Staff"); await expect(desk).toHaveURL(/counter|dashboard/)
  await desk.goto(`/o/${o.slug}/counter`)
  await desk.getByRole("button", { name: /^Counter 1/ }).click()
  await desk.getByRole("button", { name: "Call next customer" }).click()
  await expect(desk.getByRole("button", { name: "Start service" })).toBeVisible()
  await expect(desk.getByText("Secret Name").first()).toBeVisible()

  await expect(page.getByText("Go to Counter 1")).toBeVisible()
  await expect.poll(() => page.evaluate(() => (window as unknown as { sent: string[] }).sent)).toEqual([`Your turn: ${label}`])
  await expect(screen.getByText(label, { exact: true })).toBeVisible()
  await expect.poll(() => screen.evaluate(() => (window as unknown as { said: string[] }).said.join())).toContain("please go to Counter 1")
  expect(await screen.content()).not.toContain("Secret Name")
  await accessible(screen)

  await desk.waitForTimeout(3100) // a second call within 3 seconds counts as a double tap
  await desk.getByRole("button", { name: "Recall" }).click()
  await expect(page.getByText("This is a repeat call. Please go now.")).toBeVisible()
  await desk.getByRole("button", { name: "Start service" }).click()
  await expect(page.getByText("You are being served")).toBeVisible()
  await desk.getByRole("button", { name: "Complete service" }).click()
  await expect(page.getByText("Visit complete")).toBeVisible()
  await page.getByText("5", { exact: true }).click()
  await page.getByRole("button", { name: "Send feedback" }).click()
  await expect(page.getByText("Thanks for your feedback.")).toBeVisible()
  expect(await admin("select rating from feedback where organization_id = $1", [o.id])).toEqual([{ rating: 5 }])
  expect([...seen, ...errors.flat()]).toEqual([])
  await desk.context().close(); await screen.context().close()
})

test("the kiosk gives a ticket and clears itself for the next person", async ({ page }) => {
  const o = await org(), seen = problems(page)
  await page.clock.install()
  await page.goto(`/kiosk/${o.branch.join_code}`)
  await accessible(page)
  await page.getByRole("button", { name: new RegExp(o.service.name) }).click()
  const regular = page.getByRole("button", { name: "Regular" }), done = page.getByRole("heading", { name: "Take your ticket number" })
  await expect(regular.or(done)).toBeVisible()
  if (await regular.isVisible()) await regular.click()
  await expect(done).toBeVisible()
  await expect(page.getByLabel("QR code to follow this ticket")).toBeVisible()
  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("button", { name: "Print" })).toBeHidden()
  await expect(page.getByText(/^Ticket G-\d+$/)).toBeVisible()
  await page.emulateMedia({ media: "screen" })
  await page.clock.runFor(32_000)
  await expect(page.getByRole("heading", { name: "What do you need today?" })).toBeVisible()
  await expect(page.getByText(/^Ticket G-\d+$/)).toHaveCount(0)
  expect(seen).toEqual([])
})

test("installable, offline page, and protective headers", async ({ page, context }) => {
  const first = (await page.goto("/login"))!.headers()
  expect(first["content-security-policy"]).toContain("frame-ancestors 'none'")
  expect(first["x-content-type-options"]).toBe("nosniff")
  expect(first["x-powered-by"]).toBeUndefined()
  const manifest = await (await page.request.get("/manifest.webmanifest")).json() as { icons: { src: string }[] }
  for (const { src } of manifest.icons) expect((await page.request.get(src)).status(), src).toBe(200)
  // The browser refuses to send anything to a site that is not ours.
  expect(await page.evaluate(() => fetch("https://example.com/").then(() => "sent", () => "blocked"))).toBe("blocked")
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true))
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true)
  await context.setOffline(true)
  // The browser cuts off the page and its service worker one after the other, so the first try can still get through.
  await expect(async () => { await page.goto("/explore"); await expect(page.getByRole("heading", { name: "You are offline" })).toBeVisible({ timeout: 2000 }) }).toPass({ timeout: 15_000 })
  expect(await page.evaluate(async () => (await Promise.all((await caches.keys()).map(async (k) => (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname)))).flat().sort())).toEqual(["/icon-192.png", "/offline.html"])
  await context.setOffline(false)
  await page.getByRole("link", { name: "Try again" }).click()
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("You are offline")
})
