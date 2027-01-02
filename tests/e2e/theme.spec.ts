import { expect, test, type Locator, type Page } from "@playwright/test"
import jsQR from "jsqr"
import { loginAs, org } from "./helpers"

const theme = (page: Page) => page.locator("html")
/** Reads a QR code from a picture of the screen, as a phone camera would. */
async function scan(page: Page, code: Locator) {
  await code.scrollIntoViewIfNeeded()
  const png = (await code.screenshot()).toString("base64")
  const { data, w, h } = await page.evaluate(async (src) => { const i = new Image(); i.src = `data:image/png;base64,${src}`; await i.decode(); const c = document.createElement("canvas"); c.width = i.width + 80; c.height = i.height + 80; const g = c.getContext("2d")!; g.fillStyle = "#121d35"; g.fillRect(0, 0, c.width, c.height); g.drawImage(i, 40, 40); return { data: [...g.getImageData(0, 0, c.width, c.height).data], w: c.width, h: c.height } }, png)
  return jsQR(new Uint8ClampedArray(data), w, h)?.data ?? null
}

test("the theme follows the device, can be chosen, and is remembered", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" })
  await page.goto("/explore"); await expect(theme(page)).toHaveAttribute("data-theme", "dark")
  await page.emulateMedia({ colorScheme: "light" }); await expect(theme(page)).toHaveAttribute("data-theme", "light")
  await page.getByRole("button", { name: "Use dark mode" }).click()
  await expect(theme(page)).toHaveAttribute("data-theme", "dark"); await expect(page.getByRole("button", { name: "Use light mode" })).toBeVisible()
  await page.reload(); await expect(theme(page)).toHaveAttribute("data-theme", "dark")
  const dark = await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor)
  // Even before any of the app's code has loaded, the right colors are there.
  await page.route("**/_next/static/**/*.js", (r) => r.abort())
  await page.goto("/explore", { waitUntil: "commit" }); await page.locator("h1").first().waitFor()
  expect(await page.evaluate(() => [document.documentElement.dataset.theme, getComputedStyle(document.documentElement).backgroundColor])).toEqual(["dark", dark])
})

test("QR codes still scan in dark mode", async ({ page }) => {
  const o = await org()
  await page.emulateMedia({ colorScheme: "dark" })
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/poster/${o.slug}`); await expect(theme(page)).toHaveAttribute("data-theme", "dark")
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  const codes = page.locator("main [role=img]:has(svg)"); await expect(codes.first()).toBeVisible()
  expect(await scan(page, codes.first())).toContain("http://localhost:3100/")
  await page.goto(`/o/${o.slug}/settings`); const share = page.locator("#share [role=img]:has(svg)").first()
  await expect(share).toBeVisible(); expect(await scan(page, share)).toContain("http://localhost:3100/")
})

for (const mode of ["scrolling", "reduced motion", "no scroll animations"] as const) test(`the home page tells its whole story with ${mode}`, async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  await page.emulateMedia({ reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" })
  if (mode === "no scroll animations") await page.route("**/*.css", async (r) => { const a = await r.fetch(), css = await a.text(); expect(css).toContain("animation-timeline"); await r.fulfill({ response: a, body: css.replace(/@supports\s*\(animation-timeline:\s*view\(\)\)/g, "@supports (display: nothing)") }) })
  await page.goto("/")
  for (const h of await page.getByRole("heading").all()) { await h.scrollIntoViewIfNeeded(); await expect(h).toBeVisible() }
  // The phone beside the steps follows the step being read. Small screens have one phone for each step.
  const turn = page.getByRole("heading", { name: "Orange means go." }); await turn.evaluate((e) => e.scrollIntoView({ block: "center", behavior: "instant" }))
  await expect(page.getByRole("img", { name: "it is your turn, go to Counter 2" }).filter({ visible: true })).toBeVisible()
  await page.getByRole("button", { name: "Call next customer" }).click()
  await expect(page.getByRole("img", { name: "The phone of B-042 says: go to Counter 2" })).toBeVisible()
  const counter = page.getByRole("button", { name: "Start service" }); await counter.click(); await page.getByRole("button", { name: "Complete service" }).click()
  await expect(page.getByText("waiting for this counter")).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
  expect(errors).toEqual([])
})
