import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { createECDH, randomBytes } from "node:crypto"
import { createRequire } from "node:module"
import { admin, loginAs, member, org, user } from "./helpers"
const { decrypt } = createRequire(__filename)("http_ece") as { decrypt: (b: Buffer, o: object) => Buffer }
const API = "http://localhost:54341"

/** The test browser has no real alert service, so this gives it a device whose messages the test can read. */
async function device(page: Page, kind = "phone") {
  const keys = createECDH("prime256v1"), auth = randomBytes(16), endpoint = `${API}/test/push/${kind}-${randomBytes(6).toString("hex")}`
  const json = { endpoint, keys: { p256dh: keys.generateKeys("base64url"), auth: auth.toString("base64url") } }
  await page.addInitScript((j) => {
    const s = { ...j, toJSON: () => j, unsubscribe: async () => { sessionStorage.removeItem("on"); return true } } as unknown as PushSubscription
    PushManager.prototype.subscribe = async () => { sessionStorage.setItem("on", "1"); return s }
    PushManager.prototype.getSubscription = async () => (sessionStorage.getItem("on") ? s : null)
  }, json)
  const received = async () => ((await (await fetch(`${API}/test/push`)).json()) as { path: string; body: string; authorization: string; urgency: string }[]).filter((m) => endpoint.endsWith(m.path))
    .map((m) => { expect(m.authorization).toMatch(/^vapid t=.+, k=.+/); expect(m.urgency).toBe("high"); return JSON.parse(decrypt(Buffer.from(m.body, "base64"), { version: "aes128gcm", privateKey: keys, authSecret: auth.toString("base64url") }).toString()) as { title: string; path: string } })
  return { endpoint, received }
}
const accessible = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])

test("someone without an account closes the page and still gets the call", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000)
  const o = await org(), staff = await member(o.id, "staff"), d = await device(page)
  await page.context().grantPermissions(["notifications"], { origin: baseURL })
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await expect(page.getByText("You can close this page. The alert still comes to this device.")).toBeVisible()
  await page.getByRole("button", { name: "Turn on sound and alert" }).click()
  await expect(page.getByText("Alerts are on. You can close this page.")).toBeVisible()
  await accessible(page)
  const path = new URL(page.url()).pathname
  await page.goto("about:blank")
  const desk = await (await browser.newContext({ baseURL })).newPage()
  await loginAs(desk, staff, "Staff"); await desk.waitForURL(/counter/)
  await desk.getByRole("button", { name: /^Counter 1/ }).click()
  await desk.getByRole("button", { name: "Call next customer" }).click()
  await expect.poll(d.received).toEqual([expect.objectContaining({ title: "It's your turn: G-001", body: "Please go to Counter 1.", path })])
  await desk.context().close()
})

test("a customer turns alerts on, tests them, and signing out stops them", async ({ page, baseURL }) => {
  const id = await user("Customer"), d = await device(page)
  await page.context().grantPermissions(["notifications"], { origin: baseURL })
  await loginAs(page, id); await page.waitForURL(/customer/)
  await page.goto("/account")
  await page.getByRole("button", { name: "Turn on alerts" }).click()
  await expect(page.getByText("You get an alert here even when Ducq is closed.")).toBeVisible()
  await page.getByRole("button", { name: "Send a test alert" }).click()
  await expect(page.getByText("Test sent. It should appear in a moment.")).toBeVisible()
  expect(await d.received()).toEqual([expect.objectContaining({ title: "Test alert" })])
  await page.getByRole("button", { name: /^Notifications/ }).click()
  await expect(page.getByText(/also sent to your device/)).toBeVisible()
  await accessible(page)
  await page.keyboard.press("Escape")
  // The same messages as a full page, which phones open from the bottom bar.
  const tab = page.getByRole("navigation", { name: "Quick links" }).getByRole("link", { name: "Alerts" })
  if (await tab.isVisible()) await tab.click(); else await page.goto("/alerts")
  await expect(page.getByRole("heading", { level: 1, name: "Alerts" })).toBeVisible()
  const row = page.locator("main li").filter({ hasText: "Test alert" }); await expect(row).toContainText(", new")
  await page.getByRole("button", { name: "Mark all read" }).click(); await expect(row).not.toContainText(", new")
  await expect(page.getByRole("button", { name: "Mark all read" })).toHaveCount(0)
  await accessible(page)
  await page.getByRole("button", { name: "Menu" }).click()
  await page.getByRole("button", { name: "Sign out" }).click()
  await page.waitForURL(/login/)
  expect(await admin("select 1 from push_devices where endpoint = $1", [d.endpoint])).toEqual([])
})

test("a device that no longer exists is reported and the message stays in the app", async ({ page, baseURL }) => {
  const id = await user("Customer"); await device(page, "gone")
  await page.context().grantPermissions(["notifications"], { origin: baseURL })
  await loginAs(page, id); await page.waitForURL(/customer/)
  await page.goto("/account")
  await page.getByRole("button", { name: "Turn on alerts" }).click()
  await page.getByRole("button", { name: "Send a test alert" }).click()
  await expect(page.getByText("The test could not reach this device.", { exact: false })).toBeVisible()
  await page.reload()
  await page.getByRole("button", { name: /^Notifications/ }).click()
  await expect(page.getByText(/could not reach your device/)).toBeVisible()
})

test("signed-out visitors cannot start the sender", async ({ request }) => { expect((await request.post("/api/push")).status()).toBe(401) })
