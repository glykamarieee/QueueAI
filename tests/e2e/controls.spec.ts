import { expect, test, type Page } from "@playwright/test"
import { join } from "../db/helpers"
import { address, admin, credentials, fillPerson, loginAs, mailLink, member, org, user, pastWelcome } from "./helpers"

const button = (page: Page, name: string | RegExp) => page.getByRole("button", { name, exact: true })
const dialog = (page: Page) => page.getByRole("dialog")

test("counter options: confirm priority, back to regular, urgent, and call out of order with a reason", async ({ page }) => {
  test.setTimeout(90_000)
  const o = await org(), staff = await member(o.id, "staff", o.branch.id)
  await join(o.service.join_code)
  const { token } = await join(o.service.join_code, { p_category: o.categories[0] })
  await loginAs(page, staff, "Staff"); await expect(page).toHaveURL(/counter/)
  await button(page, "Counter 1").click()
  const lane = async () => (await admin<{ priority: string }>("select priority from tickets where access_token = $1", [token]))[0].priority
  const options = () => page.getByRole("listitem").filter({ hasText: "G-002" }).getByRole("button", { name: /Options/ }).click()

  await options(); await button(page, "Confirm priority").click()
  await expect(page.getByText("G-002 moved to the priority lane")).toBeVisible(); expect(await lane()).toBe("priority")
  await button(page, "Dismiss").first().click()
  await expect(page.getByText("G-002 moved to the priority lane")).toHaveCount(0)
  await options(); await button(page, "Move to regular lane").click()
  await expect(page.getByText("G-002 moved to the regular lane")).toBeVisible(); expect(await lane()).toBe("standard")
  await options(); await dialog(page).getByLabel("Out of order").selectOption({ label: "Mark as urgent" })
  await dialog(page).getByLabel("Reason").fill("Feeling faint"); await button(page, "Continue").click()
  await expect(dialog(page)).toHaveCount(0); expect(await lane()).toBe("urgent")
  await options(); await dialog(page).getByLabel("Out of order").selectOption({ label: "Call this customer now" })
  await dialog(page).getByLabel("Reason").fill("Needs help first"); await button(page, "Continue").click()
  await expect(page.locator("p.animate-call")).toHaveText("G-002")
  expect((await admin<{ reason: string }>("select details ->> 'reason' reason from ticket_events e join tickets t on t.id = e.ticket_id where t.access_token = $1 and details ? 'reason' order by e.id", [token])).map((r) => r.reason)).toEqual(["Feeling faint", "Needs help first"])

  // A counter cannot be closed while someone is being helped.
  await expect(button(page, "Close counter")).toBeDisabled()
  await button(page, "Start service").click(); await button(page, /^Complete/).click()
  await expect(button(page, "Close counter")).toBeEnabled(); await button(page, "Close counter").click()
  await expect(page.getByText("Counter 1 is closed")).toBeVisible()
  expect(await admin("select 1 from counters where organization_id = $1 and operator_id is not null", [o.id])).toEqual([])
})

test("an owner adds, edits and turns off a priority group, and customers see the change", async ({ page }) => {
  const o = await org()
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/organization`)
  await button(page, "Add group").click()
  await dialog(page).getByLabel("Name").fill("Blood donors"); await dialog(page).getByLabel("Instructions (optional)").fill("Show your donor card")
  await dialog(page).getByLabel("Require a proof document").check(); await dialog(page).getByLabel("Approval is valid for (days)").fill("90")
  await button(page, "Add group").last().click()
  const row = page.getByRole("listitem").filter({ hasText: "Blood donors" })
  await expect(row).toContainText("Proof required, valid 90 days")
  await page.goto(`/j/${o.service.join_code}`); await page.getByLabel("Priority Lane").check()
  await expect(page.getByLabel("Priority Type")).toContainText("Blood donors")
  await page.goto(`/o/${o.slug}/organization`)
  await row.getByRole("button", { name: /Edit/ }).click(); await dialog(page).getByLabel("Offer this group").uncheck(); await dialog(page).getByRole("button", { name: "Save changes" }).click()
  await expect(row.getByText("Off", { exact: true })).toBeVisible()
  await page.goto(`/j/${o.service.join_code}`); await page.getByLabel("Priority Lane").check()
  await expect(page.getByLabel("Priority Type")).not.toContainText("Blood donors")
})

test("a customer deletes a priority request, or keeps it", async ({ page }) => {
  const o = await org(), c = await user("Cora")
  await admin("insert into customer_priority_requests (organization_id, customer_id, category_id) values ($1, $2, $3)", [o.id, c, o.categories[0]])
  const left = async () => (await admin("select 1 from customer_priority_requests where customer_id = $1", [c])).length
  await loginAs(page, c); await expect(page).toHaveURL(/customer$/)
  await page.goto("/customer/priority")
  await button(page, "Delete request").click(); await dialog(page).getByRole("button", { name: "Go back" }).click()
  await expect(dialog(page)).toHaveCount(0); expect(await left()).toBe(1)
  await button(page, "Delete request").click(); await dialog(page).getByRole("button", { name: "Delete request" }).click()
  await expect(button(page, "Delete request")).toHaveCount(0); expect(await left()).toBe(0)
})

test("a new customer can ask for the confirmation email again, and the newest link works", async ({ page }) => {
  const email = address("again")
  await page.goto("/signup"); await fillPerson(page, email)
  await button(page, "Create Account").click()
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()
  const first = await mailLink(email)
  await button(page, "Send again").click()
  await expect(page.getByText("Link sent again")).toBeVisible() // the browser now holds the other half of the new link
  await expect.poll(() => mailLink(email)).not.toBe(first)
  await page.goto(await mailLink(email)); await pastWelcome(page); await expect(page).toHaveURL(/customer$/)
})

test("someone signed in with the wrong account can switch from the invitation page", async ({ page }) => {
  const o = await org(), other = await user("Other"), invited = await user("Invited"), email = await credentials(invited)
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/team`)
  await button(page, "Invite Employee").click(); await dialog(page).getByLabel(/email/i).fill(email); await button(page, "Create invitation").click()
  const link = await dialog(page).locator("input[readonly]").inputValue()
  await page.context().clearCookies()
  await loginAs(page, other); await expect(page).toHaveURL(/customer$/)
  await page.goto(link)
  await button(page, "Sign out and continue").click()
  await expect(button(page, "Sign out and continue")).toHaveCount(0)
  expect(await admin("select 1 from organization_memberships where organization_id = $1 and user_id = $2", [o.id, other])).toEqual([])
})

test("the Super Admin posts a notice for all workspaces and closes a support request", async ({ page }) => {
  const o = await org(), boss = await user("Boss"), text = `Maintenance ${o.slug.slice(-6)}`
  await admin("insert into platform_admins values ($1)", [boss])
  await admin("insert into support_requests (organization_id, created_by, subject, message) values ($1, $2, $3, 'Hello')", [o.id, o.owner, text])
  await loginAs(page, boss, "Super Admin"); await expect(page).toHaveURL(/platform/)
  await page.goto("/platform?tab=support")
  await button(page, `Reply to ${text}`).click(); await dialog(page).getByLabel("Reply", { exact: true }).fill("Done"); await dialog(page).getByLabel("Close this request").check()
  await dialog(page).getByRole("button", { name: "Send reply" }).click()
  await expect.poll(async () => (await admin("select status, reply from support_requests where organization_id = $1", [o.id]))[0]).toEqual({ status: "closed", reply: "Done" })
  await page.goto("/platform?tab=settings")
  try {
    await page.getByLabel("Notice for all workspaces").fill(text); await button(page, "Save changes").click()
    await expect(page.getByText("Changes saved")).toBeVisible()
    await page.context().clearCookies()
    await loginAs(page, o.owner, "Organization Admin")
    await expect(page.getByText(text)).toBeVisible()
  } finally { await admin("update platform_settings set announcement = null") }
})

test("reports open the print window", async ({ page }) => {
  const o = await org()
  await page.addInitScript(() => { window.print = () => { document.title = "printed" } })
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/reports`)
  await button(page, "Print or save as PDF").click()
  await expect(page).toHaveTitle("printed")
})

test("a page that failed on the server loads again with Try again", async ({ page }) => {
  const o = await org()
  await loginAs(page, o.owner, "Organization Admin"); await page.waitForURL(/dashboard/)
  await admin("update organizations set timezone = 'Not/AZone' where id = $1", [o.id])
  await page.goto(`/o/${o.slug}/reports`)
  await expect(page.getByRole("heading", { name: "This page could not load" })).toBeVisible()
  await admin("update organizations set timezone = 'UTC' where id = $1", [o.id])
  await page.getByRole("button", { name: "Try again" }).click()
  await expect(page.getByRole("heading", { name: "Reports", level: 1 })).toBeVisible()
})
