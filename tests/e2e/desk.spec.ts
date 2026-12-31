import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import QRCode from "qrcode"
import { admin, loginAs, member, org, user } from "./helpers"

const tidy = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}

test("a customer books, moves and cancels; staff check in and mark missed", async ({ page, browser, baseURL }) => {
  test.setTimeout(120_000)
  const o = await org(), cora = await user("Cora"), dan = await user("Dan"), staff = await member(o.id, "staff", o.branch.id)
  await admin("update services set appointments_enabled = true, slot_minutes = 30, slot_capacity = 2, lead_minutes = 0, cancel_minutes = 60 where id = $1", [o.service.id])
  await admin("insert into business_hours select $1, d, '00:00', '23:59' from generate_series(0, 6) d", [o.branch.id])
  await loginAs(page, cora); await expect(page).toHaveURL(/customer$/)
  await page.goto(`/book/${o.service.join_code}`)
  await page.getByLabel("Day").fill(new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10))
  await page.getByText("10:00 AM", { exact: true }).click()
  await tidy(page)
  await page.getByRole("button", { name: "Book appointment" }).click()
  await expect(page).toHaveURL(/customer$/)
  await expect(page.getByText(/^[A-Z][a-z]+ \d+, 10:00 AM$/)).toBeVisible()
  await page.getByRole("link", { name: "Change time" }).click()
  await page.getByLabel("Day").fill(new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10))
  await page.getByText("11:30 AM", { exact: true }).click()
  await page.getByRole("button", { name: "Move appointment" }).click()
  await expect(page).toHaveURL(/customer$/)
  await expect(page.getByText(/^[A-Z][a-z]+ \d+, 11:30 AM$/)).toBeVisible()
  await page.getByRole("button", { name: "Cancel", exact: true }).click()
  await page.getByRole("button", { name: "Cancel appointment" }).click()
  await expect(page.getByText("Appointment cancelled", { exact: true })).toBeVisible()
  expect(await admin("select status from appointments where customer_id = $1", [cora])).toEqual([{ status: "cancelled" }])

  // Two people today: one arrives, one is late. Both times stay inside today in UTC.
  await admin(`insert into appointments (organization_id, branch_id, service_id, customer_id, starts_at, seat) select $1, $2, $3, x.c, date_trunc('day', now() at time zone 'UTC') at time zone 'UTC' + interval '1 second' * x.s, x.s from (values ($4::uuid, 1), ($5::uuid, 2)) x(c, s)`, [o.id, o.branch.id, o.service.id, cora, dan])
  const desk = await (await browser.newContext({ baseURL, viewport: page.viewportSize() })).newPage()
  await loginAs(desk, staff, "Staff"); await expect(desk).toHaveURL(/counter/)
  await desk.getByRole("button", { name: /^Check in Cora/ }).click()
  await expect(desk.getByText(/Cora.* is in the queue/)).toBeVisible()
  await expect(desk.getByText("Checked in", { exact: true })).toBeVisible()
  await expect(desk.getByText("Appointment", { exact: true })).toBeVisible()
  await desk.getByRole("button", { name: /^Mark Dan/ }).click()
  await expect(desk.getByText("Missed", { exact: true })).toBeVisible()
  await tidy(desk)
  await desk.context().close()
})

test("staff find a ticket by number, name or its QR code", async ({ page }) => {
  const o = await org(), other = await org(), staff = await member(o.id, "staff", o.branch.id)
  const add = async (x: typeof o, n: number, name: string) => (await admin<{ access_token: string }>(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, customer_name) values ($1, $2, $3, $3, $4, 'G-00' || $4::int, (now() at time zone 'UTC')::date, 'web', $5) returning access_token`, [x.id, x.branch.id, x.service.id, n, name]))[0].access_token
  await add(o, 1, "Ana"); const two = await add(o, 2, "Ben"), foreign = await add(other, 7, "Eve")
  // A fake camera that shows whatever code the test sets.
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const c = document.createElement("canvas"), d = c.getContext("2d")!; c.width = c.height = 480
      const paint = () => { const src = localStorage.getItem("code"), i = new Image(); i.onload = () => { d.fillStyle = "#fff"; d.fillRect(0, 0, 480, 480); d.drawImage(i, 60, 60, 360, 360) }; if (src) i.src = src }
      setInterval(paint, 100); paint()
      return c.captureStream(15)
    }
  })
  await loginAs(page, staff, "Staff"); await expect(page).toHaveURL(/counter/)
  const row = (label: string) => page.getByRole("listitem").filter({ hasText: label })
  await expect(row("G-001")).toBeVisible()
  await page.getByLabel("Find a ticket").fill("g2")
  await expect(row("G-001")).toHaveCount(0); await expect(row("G-002")).toBeVisible()
  await page.getByLabel("Find a ticket").fill("ana")
  await expect(row("G-001")).toBeVisible(); await expect(row("G-002")).toHaveCount(0)
  await page.getByLabel("Find a ticket").fill("nobody")
  await expect(page.getByText("No waiting ticket matches")).toBeVisible()
  await admin("update tickets set status = 'cancelled' where access_token = $1", [await add(o, 3, "Cid")])
  await page.getByLabel("Find a ticket").fill("G-003"); await page.getByLabel("Find a ticket").press("Enter")
  await expect(page.getByText("G-003, General: Cancelled")).toBeVisible()
  const show = async (text: string) => { const code = await QRCode.toDataURL(text, { width: 360 }); await page.evaluate((c) => localStorage.setItem("code", c), code) }
  await show("https://example.com/menu")
  await page.getByRole("button", { name: "Scan" }).click()
  await expect(page.getByText("That is not a QueueAI ticket.")).toBeVisible()
  await tidy(page)
  await show(`http://localhost:3100/t/${two}`)
  await expect(page.getByText("G-002, General: Waiting")).toBeVisible()
  await expect(page.getByLabel("Find a ticket")).toHaveValue("G-002")
  await show(`http://localhost:3100/t/${foreign}`)
  await page.getByRole("button", { name: "Scan" }).click()
  await expect(page.getByText("No ticket found at your branch. Check the number or the code.")).toBeVisible()
})

test("QR posters print, download and point to the right place; replaced codes stop working", async ({ page }) => {
  const o = await org()
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/settings`)
  await page.getByRole("link", { name: "Print poster" }).click()
  await expect(page.getByRole("heading", { name: "Scan to join the queue" })).toBeVisible()
  await expect(page.getByText(`/b/${o.branch.join_code}`)).toBeVisible()
  await tidy(page)
  await page.getByRole("combobox", { name: "Code for" }).selectOption({ label: "Service: General" })
  await expect(page.getByText(`/j/${o.service.join_code}`)).toBeVisible()
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Download QR code" }).click()])
  expect(file.suggestedFilename()).toBe("queueai-service-general.png")
  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("combobox", { name: "Code for" })).toBeHidden(); await expect(page.getByRole("img", { name: /QR code/ })).toBeVisible()
  await page.emulateMedia({ media: "screen" })
  await page.goto(`/o/${o.slug}/settings`)
  await page.getByRole("button", { name: "Replace QR code" }).click()
  await page.getByRole("button", { name: "Replace", exact: true }).click()
  await expect(page.getByText("New QR code created")).toBeVisible()
  await page.goto(`/b/${o.branch.join_code}`)
  await expect(page.getByRole("heading", { level: 1 })).not.toHaveText("Test Org")
  // Staff cannot open posters.
  await loginAs(page, await member(o.id, "staff", o.branch.id), "Staff"); await expect(page).toHaveURL(/counter/)
  await page.goto(`/poster/${o.slug}`); await expect(page).toHaveURL(/counter/)
})

test("a day picked before the page has finished loading is the day that gets offered", async ({ page }) => {
  const o = await org(), cora = await user("Cora"), day = new Date(Date.now() + 2 * 864e5)
  await admin("update services set appointments_enabled = true where id = $1", [o.service.id])
  await loginAs(page, cora); await expect(page).toHaveURL(/customer$/)
  await page.route("**/_next/static/**/*.js*", async (r) => { await new Promise((ok) => setTimeout(ok, 2500)); await r.continue() })
  await page.goto(`/book/${o.service.join_code}`, { waitUntil: "commit" })
  await page.locator("input[type=date]").fill(day.toISOString().slice(0, 10))
  const long = new Intl.DateTimeFormat("en", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }).format(day)
  await expect(page.getByRole("group", { name: `Time on ${long}` })).toBeVisible()
  await expect(page.locator("input[type=date]")).toHaveValue(day.toISOString().slice(0, 10))
})
