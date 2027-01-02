import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { admin, loginAs, member, org, user } from "./helpers"

const fresh = (id: string) => admin("update profiles set welcome = null, guide = null where id = $1", [id])
const seen = async (id: string) => (await admin<{ welcome: string | null; guide: string | null }>("select welcome, guide from profiles where id = $1", [id]))[0]
const press = (page: Page, name: string) => page.getByRole("button", { name, exact: true }).click()
const title = (page: Page) => page.getByRole("heading", { level: 1 })
/** Everything a guide could change by mistake. */
const data = async (id: string) => JSON.stringify(await admin("select (select count(*) from services s join branches b on b.id = s.branch_id where b.organization_id = $1) s, (select count(*) from invitations where organization_id = $1) i, (select count(*) from tickets t join branches b on b.id = t.branch_id where b.organization_id = $1) t, (select count(operator_id) from counters c join branches b on b.id = c.branch_id where b.organization_id = $1) c", [id]))
const axe = async (page: Page) => expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa"]).analyze()).violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([])

for (const scheme of ["light", "dark"] as const) test(`the welcome shows once, moves every way, and stays away on another device (${scheme})`, async ({ page, browser }) => {
  await page.emulateMedia({ colorScheme: scheme })
  const id = await user("Ana", true)
  await loginAs(page, id)
  await expect(page).toHaveURL(/\/welcome/)
  await expect(title(page)).toHaveText(/Take a ticket from anywhere/)
  await expect(page.getByRole("button", { name: "Back" })).toHaveCount(0)
  await axe(page)
  await press(page, "Next"); await expect(title(page)).toHaveText(/Watch the line move/); await expect(title(page)).toBeFocused()
  await page.keyboard.press("ArrowRight"); await expect(title(page)).toHaveText(/We call you/)
  await page.keyboard.press("ArrowLeft"); await expect(title(page)).toHaveText(/Watch the line/)
  await press(page, "Back"); await expect(title(page)).toHaveText(/Take a ticket/)
  // A swipe to the left goes on, a mostly vertical one does not.
  const swipe = (dx: number, dy: number) => page.evaluate(([x, y]) => { const el = document.querySelector("h1")!; for (const [t, a, b] of [["pointerdown", 300, 300], ["pointerup", 300 + x, 300 + y]] as const) el.dispatchEvent(new PointerEvent(t, { bubbles: true, pointerType: "touch", clientX: a, clientY: b })) }, [dx, dy])
  await swipe(-60, 200); await expect(title(page)).toHaveText(/Take a ticket/)
  await swipe(-120, 10); await expect(title(page)).toHaveText(/Watch the line/)
  await swipe(120, 10); await expect(title(page)).toHaveText(/Take a ticket/)
  for (let i = 0; i < 3; i++) await press(page, "Next")
  await expect(title(page)).toHaveText(/Your time is yours again/)
  await expect(page.getByRole("button", { name: "Next" })).toHaveCount(0)
  await press(page, "Open my tickets")
  await expect(page).toHaveURL(/\/customer$/)
  await expect.poll(async () => (await seen(id)).welcome).toBe("done")
  const other = await browser.newContext(), p = await other.newPage()
  await loginAs(p, id); await expect(p).toHaveURL(/\/customer$/); await other.close()
})

test("skipping is remembered, even when saving fails at first", async ({ page }) => {
  const id = await user("Ben", true)
  await page.route("**/rest/v1/profiles**", (r) => (r.request().method() === "PATCH" ? r.abort() : r.continue()))
  await loginAs(page, id)
  await expect(page).toHaveURL(/\/welcome/); await press(page, "Skip")
  await expect(page).toHaveURL(/\/customer$/)
  await page.goto("/customer"); await expect(page).toHaveURL(/\/customer$/)
  await expect.poll(async () => (await seen(id)).welcome).toBe("skipped") // the server saved it instead
})

test("a link to a queue, a ticket or a priority page is never interrupted", async ({ page }) => {
  const o = await org(), id = await user("Cara", true)
  await loginAs(page, id, "Customer", `/login?next=/j/${o.service.join_code}`)
  await expect(page).toHaveURL(new RegExp(`/j/${o.service.join_code}`))
  await page.goto(`/b/${o.branch.join_code}`); await expect(page).toHaveURL(/\/b\//)
  expect((await seen(id)).welcome).toBeNull()
})

const ROLES = [["staff", "Staff", "Open your counter", /counter$/], ["manager", "Branch Manager", "Set up what you offer", /dashboard$/], ["admin", "Organization Admin", "Set up what you offer", /dashboard$/], ["analyst", "Staff", "Every visit becomes a number", /reports$/]] as const
for (const [role, label, first, home] of ROLES) test(`${role}: own welcome and own guide, and the guide changes nothing`, async ({ page }, info) => {
  const o = await org(), id = await member(o.id, role); await fresh(id)
  const before = await data(o.id)
  await loginAs(page, id, label)
  await expect(title(page)).toHaveText(new RegExp(first))
  for (let i = 0; i < 3; i++) await press(page, "Next")
  await press(page, "Show me around")
  await expect(page).toHaveURL(home)
  const card = page.getByRole("dialog"), n = Number((await card.getByText(/^Step 1 of/).textContent())!.split(" ").at(-1))
  expect(n).toBeGreaterThanOrEqual(4); expect(n).toBeLessThanOrEqual(6)
  for (let i = 1; i <= n; i++) {
    await expect(card.getByText(`Step ${i} of ${n}`)).toBeVisible()
    await expect(page.locator(".guide [role=status]")).toBeEmpty()
    if (await card.getByText("Practice only").isVisible()) { await card.getByRole("button", { name: "Call next customer" }).click(); await card.getByRole("button", { name: "Start service" }).click(); await card.getByRole("button", { name: "Complete service" }).click(); await expect(card.getByText("Visit complete")).toBeVisible() }
    else {
      // The card never covers the framed item, and the item is on the screen.
      await page.waitForTimeout(650)
      const c = (await card.boundingBox())!, ring = await page.locator(".guide-ring b").evaluateAll((l) => { const m = l.map((e) => new DOMMatrix(getComputedStyle(e).transform)); return { x: m[0].e, y: m[0].f, r: m[2].e, b: m[2].f } }), view = page.viewportSize()!
      expect.soft(Math.min(c.x + c.width, ring.r) - Math.max(c.x, ring.x) > 1 && Math.min(c.y + c.height, ring.b) - Math.max(c.y, ring.y) > 1, `step ${i} covers its item`).toBe(false)
      expect(ring.y).toBeLessThan(view.height); expect(ring.b).toBeGreaterThan(0)
      expect(c.x).toBeGreaterThanOrEqual(0); expect(c.x + c.width).toBeLessThanOrEqual(view.width + 1); expect(c.y).toBeGreaterThanOrEqual(0); expect(c.y + c.height).toBeLessThanOrEqual(view.height + 1)
    }
    await page.screenshot({ path: `test-results/shots/guide-${role}-${i}-${info.project.name}.png` })
    await card.getByRole("button", { name: i === n ? "Finish" : "Next" }).click()
  }
  await expect(card.getByRole("heading", { name: "You are ready" })).toBeVisible()
  await card.getByRole("button", { name: "Close" }).click(); await expect(card).toHaveCount(0)
  await expect.poll(() => seen(id)).toEqual({ welcome: "done", guide: "done" })
  expect(await data(o.id)).toBe(before)
})

test("the customer guide uses the real link, keeps other buttons out of reach, and can be replayed", async ({ page, isMobile }) => {
  const id = await user("Dan")
  await loginAs(page, id); await expect(page).toHaveURL(/\/customer$/)
  const replay = async () => { await press(page, "Menu"); await page.getByRole("link", { name: "Replay guide" }).click() }
  await replay()
  const card = page.getByRole("dialog"), n = isMobile ? 6 : 5
  await expect(card.getByText(`Step 1 of ${n}`)).toBeVisible(); await expect(card.getByRole("heading")).toBeFocused()
  await expect(page.locator(".guide[data-lit]")).toBeVisible()
  await axe(page)
  await page.getByRole("link", { name: "Priority requests" }).click({ force: true }); await expect(page).toHaveURL(/\/customer$/)
  // The keyboard reaches the real link and the card, nothing else.
  const stops = new Set<string>(); for (let i = 0; i < 6; i++) { await page.keyboard.press("Tab"); stops.add((await page.evaluate(() => document.activeElement?.textContent)) ?? "") }
  expect([...stops].sort()).toEqual(["Find a place", "Next", "Skip guide"])
  await page.locator("[data-guide=find]").click()
  await expect(page).toHaveURL(/\/explore$/); await expect(card.getByText(`Step 2 of ${n}`)).toBeVisible()
  await card.getByRole("button", { name: "Back" }).click(); await expect(page).toHaveURL(/\/customer$/); await expect(card.getByText(`Step 1 of ${n}`)).toBeVisible()
  await page.keyboard.press("Escape"); await expect(card).toHaveCount(0)
  await expect.poll(async () => (await seen(id)).guide).toBe("skipped")
  await expect(page.getByRole("heading", { name: "My tickets" })).toBeFocused()
  await replay(); await expect(card.getByText(`Step 1 of ${n}`)).toBeVisible()
  await card.getByRole("button", { name: "Skip guide" }).click(); await expect(card).toHaveCount(0)
})

test("a missing item is passed over without an error", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message))
  await loginAs(page, await user("Eve")); await expect(page).toHaveURL(/\/customer$/)
  await page.addStyleTag({ content: "[data-guide=find] { display: none !important; }" })
  await press(page, "Menu"); await page.getByRole("link", { name: "Replay guide" }).click()
  await expect(page.getByRole("dialog").getByText(/^Step 2 of/)).toBeVisible()
  await expect(page).toHaveURL(/\/explore$/); expect(errors).toEqual([])
})

test("with reduced motion the welcome shows still pictures and works the same", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await loginAs(page, await user("Finn", true)); await expect(page).toHaveURL(/\/welcome/)
  const street = page.locator('img[src="/street/customer.svg"]'), spot = async () => (await street.boundingBox())!.x
  await expect(street).toBeVisible(); await expect(page.locator(".opening")).toBeHidden(); const first = await spot()
  await press(page, "Next"); await expect.poll(spot).toBeLessThan(first - 50)
  await press(page, "Skip"); await expect(page).toHaveURL(/\/customer$/)
})

test("the welcome fits every screen size", async ({ page }) => {
  await loginAs(page, await user("Gia", true)); await expect(page).toHaveURL(/\/welcome/)
  for (const [w, h] of [[320, 568], [390, 844], [768, 1024], [844, 390], [1280, 720], [1920, 1080]]) {
    await page.setViewportSize({ width: w, height: h })
    for (let i = 0; i < 4; i++) {
      const out = await page.evaluate(() => [...document.querySelectorAll("h1, button, main p:not(.sr-only)")].filter((e) => { const r = e.getBoundingClientRect(); return r.left < -1 || r.right > innerWidth + 1 }).length + Math.max(0, document.documentElement.scrollWidth - innerWidth))
      expect(out, `${w}x${h} step ${i + 1}`).toBe(0)
      if (w === 320 || w === 390 || w === 1280 || w === 768) { await page.waitForTimeout(900); await page.screenshot({ path: `test-results/shots/welcome-${w}-${i + 1}.png` }) }
      await page.keyboard.press("ArrowRight")
    }
    for (let i = 0; i < 4; i++) await page.keyboard.press("ArrowLeft")
  }
})
