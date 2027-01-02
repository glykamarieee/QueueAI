import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { join, rpc } from "../db/helpers"
import { admin, loginAs, member, org, user } from "./helpers"

const SIZES = [320, 375, 390, 430, 768, 1024, 1366, 1920]
/** Every page fits at each width and passes the automatic accessibility rules. */
async function check(page: Page, path: string, name: string) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {})
  // Screen-reader users move by title and headings: one main heading, no skipped levels, a title of its own.
  const levels = await page.evaluate(() => [...document.querySelectorAll("h1, h2, h3, h4, h5, h6")].filter((h) => h.checkVisibility()).map((h) => Number(h.tagName[1])))
  expect(levels.filter((l) => l === 1), `${name} main headings`).toHaveLength(1)
  levels.forEach((l, i) => expect(l - (levels[i - 1] ?? 0), `${name} headings ${levels}`).toBeLessThanOrEqual(i ? 1 : 2))
  expect((await page.title()).trim(), `${name} title`).not.toBe("")
  for (const width of SIZES) {
    await page.setViewportSize({ width, height: 900 })
    // For one frame after a resize, sizes based on the screen width still use the old width.
    await page.evaluate(async () => { for (let i = 0; i < 2; i++) await new Promise(requestAnimationFrame) })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} at ${width}`).toBeLessThanOrEqual(0)
    if (width === 320 || width === 1366) await page.screenshot({ path: `test-results/shots/${name}-${width}.png`, fullPage: true })
  }
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ reducedMotion: "reduce", colorScheme })
    await expect(page.locator("html")).toHaveAttribute("data-theme", colorScheme)
    // Colors fade for a moment after the switch. Measure what people see once it is finished.
    await page.evaluate(async () => { for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame); await Promise.allSettled(document.getAnimations().filter((a) => a instanceof CSSTransition).map((a) => a.finished)) })
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
    expect(violations.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`), `${name} ${colorScheme}`).toEqual([])
  }
  for (const width of [390, 1366]) { await page.setViewportSize({ width, height: 900 }); await page.screenshot({ path: `test-results/shots/${name}-dark-${width}.png`, fullPage: true }) }
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "light" })
}
test("public pages", async ({ page }) => { test.setTimeout(90_000); for (const p of ["login", "signup", "signup/organization", "forgot", "reset"]) await check(page, `/${p}`, p.replace("/", "-")) })
test("pages for people in a queue", async ({ page }) => {
  test.setTimeout(120_000)
  const o = await org([{ name: "A service with quite a long name for small screens", prefix: "LONG", minutes: 5 }]), { token } = await join(o.service.join_code)
  await admin("update branches set announcement = 'Bring one valid ID', address = '1 River Road, Manila' where id = $1", [o.branch.id])
  for (const [p, n] of [["/", "home"], ["/explore", "explore"], [`/b/${o.branch.join_code}`, "branch"], [`/t/${token}`, "ticket"], [`/kiosk/${o.branch.join_code}`, "kiosk"], [`/display/${o.branch.join_code}`, "display"], ["/nothing-here", "not-found"]]) await check(page, p, n)
})
test("customer pages", async ({ page }) => {
  test.setTimeout(120_000)
  const id = await user("Cora"), o = await org()
  await admin("update services set appointments_enabled = true where id = $1", [o.service.id]); await join(o.service.join_code, { p_source: "web" }, id)
  await admin("insert into customer_priority_requests (organization_id, customer_id, category_id) values ($1, $2, $3)", [o.id, id, o.categories[0]])
  await loginAs(page, id); await expect(page).toHaveURL(/customer$/)
  for (const [p, n] of [["/alerts", "alerts"], ["/customer/priority", "customer-priority"], ["/account", "account"], ["/onboarding", "onboarding"], ["/customer", "customer"], [`/book/${o.service.join_code}`, "book"], [`/j/${o.service.join_code}`, "join"]]) await check(page, p, n)
})
test("workspace pages", async ({ page }) => {
  test.setTimeout(180_000)
  const o = await org(), c = await user("Cora"), a = await org()
  await member(o.id, "staff", o.branch.id)
  await admin("insert into customer_priority_requests (organization_id, customer_id, category_id, message) values ($1, $2, $3, 'Hello')", [o.id, c, o.categories[0]])
  await admin("insert into organization_memberships (organization_id, user_id, role) values ($1, $2, 'staff')", [a.id, o.owner])
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await check(page, "/start", "start")
  for (const s of ["dashboard", "counter", "reports", "planning", "settings", "knowledge", "priority", "team", "activity", "organization"]) await check(page, `/o/${o.slug}/${s}`, `o-${s}`)
  await check(page, `/poster/${o.slug}`, "poster")
})
test("a counter with a called customer, and the waiting-room screen with several calls", async ({ page, context }) => {
  test.setTimeout(120_000)
  const o = await org(), two = await member(o.id, "staff", o.branch.id)
  for (let i = 0; i < 4; i++) await join(o.service.join_code, { p_name: "Ana" })
  await admin("update branches set announcement = 'Bring one valid ID' where id = $1", [o.branch.id])
  await admin("insert into counters (organization_id, branch_id, name) values ($1, $2, 'Window 2')", [o.id, o.branch.id])
  const counters = await admin<{ id: string; name: string }>("select id, name from counters where branch_id = $1 order by name", [o.branch.id])
  await rpc(two, "open_counter", { p_counter: counters[1].id }); await rpc(two, "call_next", { p_counter: counters[1].id })
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/); await page.goto(`/o/${o.slug}/counter`)
  await page.getByRole("button", { name: new RegExp(`^${counters[0].name}`) }).click()
  await page.getByRole("button", { name: "Call next customer" }).click()
  await expect(page.getByRole("button", { name: "Start service" })).toBeVisible()
  await check(page, `/o/${o.slug}/counter`, "counter-called")
  await check(await context.newPage(), `/display/${o.branch.join_code}`, "display-calls")
})
test("platform pages", async ({ page }) => {
  test.setTimeout(90_000)
  const id = await user("Boss"); await admin("insert into platform_admins values ($1)", [id])
  await loginAs(page, id, "Super Admin"); await expect(page).toHaveURL(/platform/)
  for (const t of ["organizations", "users", "support", "health", "audit", "settings"]) await check(page, `/platform?tab=${t}`, `platform-${t}`)
})
