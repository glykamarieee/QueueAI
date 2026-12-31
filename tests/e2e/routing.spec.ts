import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { admin, loginAs, member, org } from "./helpers"
import { join } from "../db/helpers"

test("visitors find their service, staff see where they are needed, and the team asks about live queues", async ({ page, browser, baseURL }) => {
  test.setTimeout(90_000)
  const o = await org([{ name: "Cashier", prefix: "C", minutes: 5 }, { name: "Registrar", prefix: "R", minutes: 5 }, { name: "Consultation", prefix: "D", minutes: 5 }]), staff = await member(o.id, "staff")
  await page.goto(`/b/${o.branch.join_code}`)
  await page.getByLabel("Not sure which service you need?").fill("I want to pay my tuition")
  const found = page.getByRole("status", { name: "Suggested services" })
  await expect(found.getByText("Cashier")).toBeVisible(); await expect(found.getByRole("listitem")).toHaveCount(1)
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  await page.getByLabel("Not sure which service you need?").fill("helicopter")
  await expect(found.getByText("No service matches those words.", { exact: false })).toBeVisible()
  await page.getByLabel("Not sure which service you need?").fill("paying")
  await found.getByRole("link", { name: "Join Cashier, suggested" }).click()
  await expect(page).toHaveURL(new RegExp(`/j/${o.services.find((s) => s.name === "Cashier")!.join_code}`))

  // Counter 1 serves only the cashier queue, and nobody serves the registrar queue.
  const registrar = o.services.find((s) => s.name === "Registrar")!, cashier = o.services.find((s) => s.name === "Cashier")!
  const [one, two] = o.counters.length > 1 ? o.counters : [o.counters[0], (await admin<{ id: string }>("insert into counters (organization_id, branch_id, name) values ($1, $2, 'Counter 2') returning id", [o.id, o.branch.id]))[0].id]
  await admin("delete from counter_services where counter_id = any($1)", [[one, two]])
  await admin("insert into counter_services (counter_id, service_id) values ($1, $2), ($3, $4)", [one, cashier.id, two, registrar.id])
  await join(registrar.join_code); await join(registrar.join_code)
  const desk = await (await browser.newContext({ baseURL, viewport: page.viewportSize() })).newPage()
  await loginAs(desk, staff, "Staff"); await desk.waitForURL(/counter/)
  await expect(desk.getByText("2 waiting for Registrar")).toBeVisible()
  await desk.getByRole("button", { name: /^Counter 1/ }).click()
  await expect(desk.getByText("2 waiting for Registrar, and no open counter serves it.", { exact: false })).toBeVisible()
  await desk.getByRole("button", { name: "Ask the assistant" }).click()
  await desk.getByLabel("Your question").fill("How many people are waiting right now?")
  await desk.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(desk.getByText("2 people waiting right now")).toBeVisible()
  expect((await new AxeBuilder({ page: desk }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  await desk.getByLabel("Your question").fill("How many customers were served this week?")
  await desk.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(desk.getByText("Your role does not include reports. Ask a manager.")).toBeVisible()
  await desk.context().close()
})
