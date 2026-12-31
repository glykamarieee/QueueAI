import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { admin, loginAs, member, org, user } from "./helpers"

const SIZES = [360, 768, 1024, 1440]
/** Every page fits at each width and passes the automatic accessibility rules. */
async function check(page: Page, path: string, name: string) {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await page.goto(path)
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  await page.waitForLoadState("networkidle", { timeout: 3000 }).catch(() => {})
  for (const width of SIZES) {
    await page.setViewportSize({ width, height: 900 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), `${name} at ${width}`).toBeLessThanOrEqual(0)
    if (width === 360 || width === 1440) await page.screenshot({ path: `test-results/shots/${name}-${width}.png`, fullPage: true })
  }
  const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
  expect(violations.map((v) => `${v.id}: ${v.nodes[0].target} ${v.nodes[0].failureSummary}`), name).toEqual([])
}
test("public pages", async ({ page }) => { test.setTimeout(90_000); for (const p of ["login", "signup", "signup/organization", "forgot", "reset"]) await check(page, `/${p}`, p.replace("/", "-")) })
test("customer pages", async ({ page }) => {
  const id = await user("Cora"), o = await org()
  await admin("insert into customer_priority_requests (organization_id, customer_id, category_id) values ($1, $2, $3)", [o.id, id, o.categories[0]])
  await loginAs(page, id); await expect(page).toHaveURL(/customer$/)
  for (const [p, n] of [["/customer/priority", "customer-priority"], ["/account", "account"], ["/onboarding", "onboarding"], [`/j/${o.service.join_code}`, "join"]]) await check(page, p, n)
})
test("workspace pages", async ({ page }) => {
  test.setTimeout(120_000)
  const o = await org(), c = await user("Cora"), a = await org()
  await member(o.id, "staff", o.branch.id)
  await admin("insert into customer_priority_requests (organization_id, customer_id, category_id, message) values ($1, $2, $3, 'Hello')", [o.id, c, o.categories[0]])
  await admin("insert into organization_memberships (organization_id, user_id, role) values ($1, $2, 'staff')", [a.id, o.owner])
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await check(page, "/start", "start")
  for (const s of ["dashboard", "counter", "reports", "planning", "settings", "knowledge", "priority", "team", "activity", "organization"]) await check(page, `/o/${o.slug}/${s}`, `o-${s}`)
})
test("platform pages", async ({ page }) => {
  const id = await user("Boss"); await admin("insert into platform_admins values ($1)", [id])
  await loginAs(page, id, "Super Admin"); await expect(page).toHaveURL(/platform/)
  for (const t of ["organizations", "users", "health", "audit", "settings"]) await check(page, `/platform?tab=${t}`, `platform-${t}`)
})
