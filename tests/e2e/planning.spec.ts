import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { admin, loginAs, member, org } from "./helpers"

const tidy = async (page: import("@playwright/test").Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
test("planning: honest without history, then a forecast from all 12 weeks", async ({ page }) => {
  test.setTimeout(90_000)
  const o = await org()
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/planning`)
  await expect(page.getByText("A forecast needs at least 21 days and 100 visits")).toBeVisible()
  await expect(page.getByText("At least 20 are needed to judge")).toBeVisible()
  // 83 days, 14 hours a day is 1,162 rows, more than one API page. The last two weeks are twice as busy.
  await admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, status, created_at, first_called_at, called_at, started_at, finished_at, call_count, predicted_seconds, predicted_low, predicted_high, baseline_seconds)
    select $1, $2, $3, $3, row_number() over (partition by d order by h, n), 'G', (now() at time zone 'UTC')::date - d, 'web', 'completed', t, t + interval '5 min', t + interval '5 min', t + interval '6 min', t + interval '10 min', 1, 360, 120, 600, 900
    from generate_series(1, 83) d, generate_series(7, 20) h, lateral generate_series(1, case when d <= 14 then 4 else 2 end) n,
      lateral (select (((now() at time zone 'UTC')::date - d) + make_interval(hours => h, mins => n * 5)) at time zone 'UTC' t) x`, [o.id, o.branch.id, o.service.id])
  await page.reload()
  await page.getByText("How good is this forecast?").click()
  await expect(page.getByText("It uses 83 days of history")).toBeVisible()
  // Both weeks before tomorrow were at 4 an hour. Losing the newest rows would show about 2 or nothing.
  const first = page.getByRole("region", { name: "Counters to consider by hour" }).locator("tbody tr").first()
  await expect(first.locator("td").first()).toHaveText("7 am")
  expect(Number(await first.locator("td").nth(1).textContent())).toBeGreaterThan(2.7)
  await expect(page.getByText(/was off by 1 min on average/)).toBeVisible()
  await expect(page.getByText("100%", { exact: true })).toBeVisible()

  const result = page.getByRole("region", { name: "Simulation result" }), wait = result.locator("tbody tr").first().locator("td")
  await page.getByLabel("People joining per hour").fill("40")
  await page.getByLabel("Minutes per visit").fill("6")
  await expect(wait.nth(2)).toContainText("min")
  const slow = await wait.nth(2).textContent()
  await page.getByLabel("Open counters").fill("8")
  await expect(wait.nth(2)).toHaveText("Under 1 min")
  expect(slow).not.toBe("Under 1 min")
  await page.getByLabel("Open counters").fill("0")
  await expect(page.getByText("Open counters must be a whole number from 1 to 50.")).toBeVisible()
  for (const name of ["Counters to consider by hour", "Simulation result", "Unusual days"]) expect(await page.getByRole("region", { name }).evaluate((e) => e.scrollWidth <= e.clientWidth), name).toBe(true)
  await page.getByRole("button", { name: "Back to the current numbers" }).click()
  await expect(page.getByLabel("Open counters")).toHaveValue("1")
  await tidy(page)
})

test("dashboard warns about a queue in trouble, reports explain the numbers, analysts can plan", async ({ page }) => {
  const o = await org()
  await admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, created_at)
    select $1, $2, $3, $3, n, 'G-00' || n, (now() at time zone 'UTC')::date, 'web', now() - interval '40 min' from generate_series(1, 4) n`, [o.id, o.branch.id, o.service.id])
  const [done] = await admin<{ id: string }>(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, status, created_at, first_called_at, started_at, finished_at, served_by)
    values ($1, $2, $3, $3, 9, 'G-009', (now() at time zone 'UTC')::date, 'web', 'completed', now() - interval '9 min', now() - interval '5 min', now() - interval '5 min', now(), $4) returning id`, [o.id, o.branch.id, o.service.id, o.owner])
  await admin("insert into feedback (ticket_id, organization_id, branch_id, service_id, rating, comment) values ($1, $2, $3, $4, 2, 'Waited too long')", [done.id, o.id, o.branch.id, o.service.id])
  await loginAs(page, o.owner, "Organization Admin")
  await expect(page.getByText("People are waiting and no counter is open. Open one.")).toBeVisible()
  await expect(page.getByText(/^Act now \d+$/)).toBeVisible()
  await tidy(page)
  await page.goto(`/o/${o.slug}/reports`)
  for (const h of ["Fairness between lanes", "Staff workload", "Customer feedback"]) await expect(page.getByRole("heading", { name: h })).toBeVisible()
  await expect(page.getByRole("region", { name: "Comment topics" })).toContainText("Waiting time")
  await tidy(page)
  await loginAs(page, await member(o.id, "analyst"), "Staff"); await expect(page).toHaveURL(/reports/)
  await page.goto(`/o/${o.slug}/planning`)
  await expect(page.getByRole("heading", { name: "What if?" })).toBeVisible()
})

test("reports sort, show peaks and export; customers see quieter times", async ({ page }, info) => {
  const o = await org()
  const [second] = await admin<{ id: string }>("insert into services (organization_id, branch_id, name, prefix) values ($1, $2, 'Zebra', 'Z') returning id", [o.id, o.branch.id])
  // Eight weeks, every day: 1 visit at 8, 6 at 9 and 10, and 1 at 11.
  await admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, status, created_at, first_called_at, started_at, finished_at)
    select $1, $2, case when h = 8 then $4::uuid else $3::uuid end, $3, row_number() over (partition by d order by h, n), 'G', (now() at time zone 'UTC')::date - d, 'web', 'completed', t, t + case when h = 8 then interval '30 min' else interval '5 min' end, t + interval '31 min', t + interval '35 min'
    from generate_series(1, 55) d, generate_series(8, 11) h, lateral generate_series(1, case when h in (9, 10) then 6 else 1 end) n,
      lateral (select (((now() at time zone 'UTC')::date - d) + make_interval(hours => h, mins => n)) at time zone 'UTC' t) x`, [o.id, o.branch.id, o.service.id, second.id])
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/reports?from=${new Date(Date.now() - 20 * 864e5).toISOString().slice(0, 10)}`)
  for (const h of ["Busiest hours", "Busiest weekdays"]) await expect(page.getByRole("heading", { name: h })).toBeVisible()
  await expect(page.getByText(/Updated .+Reload the page/)).toBeVisible()
  const top = page.getByRole("region", { name: "By service" }).locator("tbody tr").first()
  await expect(top).toContainText(o.service.name)
  await page.getByLabel("Sort tables by").selectOption("wait")
  await page.getByRole("button", { name: "Show", exact: true }).click()
  await expect(page).toHaveURL(/sort=wait/)
  await expect(top).toContainText("Zebra")
  await tidy(page)
  const [file] = await Promise.all([page.waitForEvent("download"), page.getByRole("link", { name: "Export Excel" }).click()])
  expect(file.suggestedFilename()).toMatch(/^queueai-.+\.xlsx$/)
  await file.saveAs(`.local-stack/export-${info.project.name}.xlsx`)
  await page.emulateMedia({ media: "print" })
  await expect(page.getByRole("link", { name: "Export Excel" })).toBeHidden()
  await expect(page.getByRole("heading", { name: "Busiest hours" })).toBeVisible()
  await page.emulateMedia({ media: "screen" })

  await page.goto(`/b/${o.branch.join_code}`)
  await expect(page.getByRole("heading", { name: "Plan your visit" })).toBeVisible()
  await page.getByLabel("Day").selectOption({ index: 1 })
  await expect(page.getByText("Usually quieter:")).toContainText("8 am to 9 am")
  await tidy(page)
  // Another organization's people cannot download it.
  const other = await org()
  await loginAs(page, other.owner, "Organization Admin")
  await expect(page).toHaveURL(/dashboard/)
  const refused = await page.request.get(`/o/${o.slug}/reports/export?format=xlsx`)
  expect(refused.headers()["content-disposition"]).toBeUndefined()
  expect((await refused.body()).subarray(0, 2).toString()).not.toBe("PK")
})
