import { expect, test } from "@playwright/test"
import { admin, credentials, login, loginAs, member, org, user } from "./helpers"

test("priority stays pending until reviewed, and proof files stay private", async ({ page, browser }) => {
  test.setTimeout(90_000)
  const o = await org(), other = await org(), customer = await user("Cora"), category = "Person with disability"
  await admin("update priority_categories set requires_proof = true, instructions = 'Show your card' where organization_id = $1 and name = $2", [o.id, category])
  await loginAs(page, customer)
  await expect(page).toHaveURL(/\/customer$/)

  // Joining with a group picked but not approved gives a regular ticket.
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByLabel("Priority Lane").check()
  await page.getByLabel("Priority Type").selectOption({ label: category })
  await expect(page.getByText("Not verified yet")).toBeVisible()
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await expect(page.getByText("Priority requested")).toBeVisible()
  const lanes = () => admin<{ priority: string }>("select priority from tickets where customer_id = $1 order by created_at", [customer])
  expect(await lanes()).toEqual([{ priority: "standard" }])
  await admin("update tickets set status = 'cancelled' where customer_id = $1", [customer])

  await page.goto(`/customer/priority?place=${o.service.join_code}`)
  await page.getByLabel("Priority Type").selectOption({ label: category })
  await expect(page.getByText("Show your card")).toBeVisible()
  const send = page.getByRole("button", { name: "Send request" })
  await page.getByLabel("Proof document").setInputFiles({ name: "card.pdf", mimeType: "application/pdf", buffer: Buffer.from("<script>alert(1)</script>") })
  await send.click()
  await expect(page.getByText("Use a JPG, PNG or PDF file.")).toBeVisible()
  await page.getByLabel("Proof document").setInputFiles({ name: "card.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 test card") })
  await send.click()
  await expect(page.getByText("Pending verification", { exact: true })).toBeVisible()
  const proof = (await page.getByRole("link", { name: "Document 1" }).getAttribute("href"))!
  expect(await (await page.request.get(proof)).text()).toContain("%PDF-1.4 test card")

  // Nobody else can open the file: visitor, other customer, other organization, staff.
  const open = async (id: string | null, role?: string) => {
    const c = await browser.newContext(), p = await c.newPage()
    if (id) { await loginAs(p, id, role); await p.waitForURL((u) => u.pathname !== "/login") }
    const r = await p.request.get(proof), found = (await r.text()).includes("%PDF-1.4 test card")
    if (!found || !id) await c.close()
    return { found, p, c }
  }
  for (const [id, role] of [[null], [await user()], [other.owner, "Organization Admin"], [await member(o.id, "staff"), "Staff"], [await member(o.id, "analyst"), "Staff"]] as [string | null, string?][]) expect((await open(id, role)).found, String(role)).toBe(false)
  const reviewer = await open(o.owner, "Organization Admin")
  expect(reviewer.found).toBe(true)
  await reviewer.p.goto(`/o/${o.slug}/priority`)
  await reviewer.p.getByRole("button", { name: "Approve" }).click()
  await reviewer.p.getByRole("dialog").getByRole("button", { name: "Approve" }).click()
  await expect(reviewer.p.getByRole("heading", { name: "No pending requests" }).or(reviewer.p.getByText("No pending requests"))).toBeVisible()
  await reviewer.c.close()

  await page.reload()
  await expect(page.getByText("Approved", { exact: true })).toBeVisible()
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByLabel("Priority Lane").check()
  await page.getByLabel("Priority Type").selectOption({ label: `${category} (approved)` })
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await page.waitForURL(/\/t\//)
  expect(await lanes()).toEqual([{ priority: "standard" }, { priority: "priority" }])
})

test("a rejected customer gets the reason and can still use the regular lane", async ({ page }) => {
  const o = await org(), customer = await user("Rey")
  const [r] = await admin<{ id: string }>("insert into customer_priority_requests (organization_id, customer_id, category_id) values ($1, $2, $3) returning id", [o.id, customer, o.categories[1]])
  await login(page, await credentials(await member(o.id, "manager", o.branch.id)), "Branch Manager")
  await expect(page.getByText("1 priority request is waiting")).toBeVisible()
  await page.goto(`/o/${o.slug}/priority`)
  await page.getByRole("button", { name: "Reject" }).click()
  await page.getByLabel("Reason").fill("The name does not match")
  await page.getByRole("button", { name: "Reject request" }).click()
  await expect(page.getByText("No pending requests")).toBeVisible()
  expect(await admin("select status, reviewer_id is not null as reviewed, reviewed_at is not null as dated from customer_priority_requests where id = $1", [r.id])).toEqual([{ status: "rejected", reviewed: true, dated: true }])
  await page.context().clearCookies()
  await loginAs(page, customer)
  await expect(page).toHaveURL(/\/customer$/)
  await page.goto("/customer/priority")
  await expect(page.getByText("The name does not match")).toBeVisible()
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByRole("button", { name: "Get my ticket" }).click()
  await page.waitForURL(/\/t\//)
})
