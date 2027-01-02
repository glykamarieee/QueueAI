import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { admin, loginAs, user } from "./helpers"

const tidy = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
const PAGES = [["help", "How can we help?"], ["contact", "Write to us"], ["report", "Report a problem"], ["about", "Waiting should not cost you the day"], ["privacy", "Privacy"], ["terms", "Terms of use"]] as const
for (const [path, title] of PAGES) test(`/${path} opens, reads well in light and dark, and fits small and large screens`, async ({ page }) => {
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" }); await page.goto(`/${path}`)
    await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible()
    await tidy(page)
    await page.screenshot({ path: `.local-stack/shot-${path}-${colorScheme}-${test.info().project.name}.png`, fullPage: true })
  }
  for (const width of [320, 1920]) { await page.setViewportSize({ width, height: 800 }); expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true) }
})
test("every footer link leads somewhere", async ({ page, request }) => {
  await page.goto("/about")
  const links = await page.locator("footer a").evaluateAll((a) => a.map((x) => x.getAttribute("href")!))
  expect(links.length).toBeGreaterThan(14)
  const home = await (await request.get("/")).text()
  for (const href of links) {
    if (href.startsWith("/#")) expect(home, href).toContain(`id="${href.slice(2)}"`)
    else expect((await request.get(href)).status(), href).toBe(200)
  }
})
test("help: topics, search and honest empty results", async ({ page }) => {
  await page.goto("/help")
  await expect(page.getByRole("heading", { name: "Asked most often" })).toBeVisible()
  await page.getByRole("button", { name: /^Your time and errands/ }).click()
  await expect(page.getByText("Leaving for an errand")).toBeVisible()
  await page.getByLabel("Search the help").fill("missed my turn")
  await page.getByRole("button", { name: "Search", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Answers we found" })).toBeFocused()
  await expect(page.locator("summary").first()).toHaveText("If you miss your call")
  await page.getByLabel("Search the help").fill("zzzz")
  await expect(page.getByText("No answer fits those words.")).toBeVisible()
})
test("a question and a report reach the platform administrator, who can finish and delete them", async ({ page, browser }) => {
  const mark = crypto.randomUUID().slice(0, 8)
  await page.goto("/contact")
  await page.getByLabel("Your name").fill("Maria"); await page.getByLabel("Email").fill("maria@example.test")
  await page.getByLabel("What is it about?").selectOption("My account"); await page.getByLabel("Message", { exact: true }).fill(`Question ${mark}`)
  await page.getByRole("button", { name: "Send message" }).click()
  await expect(page.getByRole("heading", { name: "We got your message" })).toBeVisible()
  await page.goto("/report")
  await page.getByText("Alerts", { exact: true }).click(); await page.getByLabel("What did you see?").fill(`Report ${mark}`)
  await page.getByRole("button", { name: "Send report" }).click()
  await expect(page.getByRole("heading", { name: "Thank you, we got your report" })).toBeVisible()

  const boss = await user("Boss"); await admin("insert into platform_admins values ($1)", [boss])
  const desk = await (await browser.newContext()).newPage()
  await loginAs(desk, boss, "Super Admin"); await expect(desk).toHaveURL(/platform/)
  await desk.goto("/platform?tab=messages")
  const item = desk.getByRole("listitem").filter({ hasText: `Question ${mark}` })
  await expect(item.getByRole("link", { name: "Answer by email" })).toHaveAttribute("href", /^mailto:maria%40example\.test/)
  await tidy(desk)
  await item.getByRole("button", { name: "Mark as done" }).click(); await expect(item.getByText("Done", { exact: true })).toBeVisible()
  await desk.screenshot({ path: `.local-stack/shot-messages-${test.info().project.name}.png` })
  const report = desk.getByRole("listitem").filter({ hasText: `Report ${mark}` })
  await report.getByRole("button", { name: "Delete" }).click(); await desk.getByRole("button", { name: "Delete message" }).click()
  await expect(report).toHaveCount(0)
  await desk.context().close()
})
