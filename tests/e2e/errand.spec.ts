import AxeBuilder from "@axe-core/playwright"
import { expect, test, type Page } from "@playwright/test"
import { join, rpc } from "../db/helpers"
import { admin, loginAs, org } from "./helpers"

const tidy = async (page: Page) => {
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
}
/** 300 past visits where every turn took 1.5 times what the formula says. */
const past = (o: Awaited<ReturnType<typeof org>>) => admin(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, status, source, created_at, first_called_at, started_at, finished_at, call_count, ahead_at_join, formula_seconds, predicted_seconds, predicted_low, predicted_high, baseline_seconds, prediction_basis)
  select $1, $2, $3, $3, 1000 + g, 'H', at::date, 'completed', 'kiosk', at, called, called, called + interval '5 min', 1, a, a * 300, a * 300, 0, 9999, a * 300, 'history'
  from (select g, 1 + g % 8 a, now() - make_interval(hours => 300 - g + 1) as at from generate_series(1, 300) g) x, lateral (select at + make_interval(secs => a * 450 + g % 5) called) c`, [o.id, o.branch.id, o.service.id])

test("a customer sees the predicted turn, runs an errand, is called back, and lets others go first", async ({ page, browser }) => {
  test.setTimeout(90_000)
  const o = await org()
  await past(o)
  await admin("insert into private.turn_models (service_id) values ($1)", [o.service.id])
  await admin("select private.train_turns($1)", [o.service.id])
  await rpc(o.owner, "open_counter", { p_counter: o.counters[0] })
  for (let i = 0; i < 4; i++) await join(o.service.join_code)
  const mine = await join(o.service.join_code)
  for (let i = 0; i < 4; i++) await join(o.service.join_code)

  await page.goto(`/t/${mine.token}`)
  await expect(page.getByText("Your turn, predicted")).toBeVisible()
  await expect(page.getByText("Predicted from what 300 past visits here have taught Ducq.")).toBeVisible()
  await expect(page.getByText(/^\d+:\d\d( [AP]M)? (to \d+:\d\d )?[AP]M$/).or(page.getByText(/^\d+:\d\d(\s[AP]M)? to \d+:\d\d\s[AP]M$/)).first()).toBeVisible()
  await expect(page.getByRole("heading", { name: "Have an errand?" })).toBeVisible()
  // 4 people at 7.5 minutes each is about 30 minutes, so a 30 minute trip is not offered.
  await expect(page.getByRole("button", { name: "30 min" })).toHaveCount(0)
  await tidy(page)
  await page.screenshot({ path: `.local-stack/shot-errand-${test.info().project.name}.png`, fullPage: true })
  await page.getByRole("button", { name: "10 min" }).click()
  await expect(page.getByRole("heading", { name: "You are on an errand" })).toBeVisible()
  await expect(page.getByText(/^Head back at about /)).toBeVisible()
  await tidy(page)

  const desk = await (await browser.newContext()).newPage()
  await loginAs(desk, o.owner, "Organization Admin"); await expect(desk).toHaveURL(/dashboard/)
  await desk.goto(`/o/${o.slug}/counter`)
  await expect(desk.getByText("Away, needs 10 min")).toBeVisible()
  for (let i = 0; i < 3; i++) {
    await desk.getByRole("button", { name: "Call next" }).click()
    await desk.getByRole("button", { name: /^Start/ }).click()
    await desk.getByRole("button", { name: /^Complete/ }).click()
    await expect(desk.getByRole("button", { name: "Call next" })).toBeVisible()
  }
  await expect(desk.getByText("Heading back")).toBeVisible()
  await expect(page.getByText("Head back now", { exact: true })).toBeVisible({ timeout: 15_000 })
  await expect(page.getByRole("heading", { name: "Time to head back" })).toBeVisible()
  await page.screenshot({ path: `.local-stack/shot-back-${test.info().project.name}.png`, fullPage: true })
  await page.getByRole("button", { name: "I am back" }).click()
  await expect(page.getByText("1 person ahead of you")).toBeVisible()

  await page.getByRole("button", { name: "I need more time" }).click()
  await page.getByRole("button", { name: "Let them go first" }).click()
  await expect(page.getByText("4 people ahead of you")).toBeVisible()
  await desk.goto(`/o/${o.slug}/planning`)
  const models = desk.getByRole("region", { name: "Turn-time models" })
  await expect(models.getByText("The model")).toBeVisible()
  await tidy(desk)
  await desk.screenshot({ path: `.local-stack/shot-models-${test.info().project.name}.png`, fullPage: true })
  await desk.context().close()
})
test("an organization can turn both features off", async ({ page, browser }) => {
  const o = await org()
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/organization`)
  await page.getByLabel("Allow errands").uncheck()
  await page.getByLabel("Allow \"I need more time\"").uncheck()
  await page.getByRole("button", { name: "Save changes" }).first().click()
  await expect(page.getByText("Changes saved")).toBeVisible()
  await rpc(o.owner, "open_counter", { p_counter: o.counters[0] })
  const all = []
  for (let i = 0; i < 9; i++) all.push(await join(o.service.join_code))
  const phone = await (await browser.newContext({ viewport: { width: 320, height: 640 } })).newPage()
  await phone.goto(`/t/${all[6].token}`)
  await expect(phone.getByText("6 people ahead of you")).toBeVisible()
  await expect(phone.getByRole("heading", { name: "Have an errand?" })).toHaveCount(0)
  await expect(phone.getByRole("heading", { name: "Need more time?" })).toHaveCount(0)
  await tidy(phone)
  await phone.context().close()
})
