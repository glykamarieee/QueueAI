import { expect, test } from "@playwright/test"
import { admin, loginAs, member, org, user } from "./helpers"

const SECTIONS = ["dashboard", "counter", "reports", "planning", "settings", "knowledge", "priority", "team", "activity", "organization"]
const CASES = [
  { role: "staff", choice: "Staff", home: "counter", title: "Staff dashboard", open: ["counter"] },
  { role: "manager", choice: "Branch Manager", home: "dashboard", title: "Branch dashboard", open: ["dashboard", "counter", "reports", "planning", "settings", "priority", "team"] },
  { role: "analyst", choice: "Staff", home: "reports", title: "Analytics dashboard", open: ["reports", "planning", "activity"] },
  { role: "admin", choice: "Organization Admin", home: "dashboard", title: "Organization dashboard", open: SECTIONS },
  { role: "owner", choice: "Organization Admin", home: "dashboard", title: "Organization owner dashboard", open: SECTIONS },
]
for (const c of CASES) test(`${c.role}: right dashboard, and typed addresses do not get further`, async ({ page }) => {
  const [o, other] = [await org(), await org()]
  await loginAs(page, await member(o.id, c.role, c.role === "manager" ? o.branch.id : null), c.choice)
  await expect(page.getByRole("heading", { name: c.title, exact: true })).toBeVisible()
  for (const s of SECTIONS) {
    await page.goto(`/o/${o.slug}/${s}`)
    await expect(page, s).toHaveURL(new RegExp(`/o/${o.slug}/${c.open.includes(s) ? s : c.home}$`))
    await expect(page.getByRole("heading", { level: 1 }), s).toBeVisible()
  }
  for (const path of [`/o/${other.slug}/${c.home}`, "/platform"]) { await page.goto(path); await expect(page.getByRole("heading", { level: 1, name: /not|find/i })).toBeVisible() }
})

test("customers and visitors cannot open any workspace", async ({ page }) => {
  const o = await org()
  for (const s of SECTIONS) { await page.goto(`/o/${o.slug}/${s}`); await expect(page).toHaveURL(/\/login/) }
  await loginAs(page, await user())
  await expect(page).toHaveURL(/\/customer$/)
  await page.getByRole("button", { name: "Menu" }).click()
  await expect(page.getByRole("link", { name: /Owner|Admin|Staff|Platform/ })).toHaveCount(0)
  for (const s of [...SECTIONS, "reports/export"]) { const r = await page.request.get(`/o/${o.slug}/${s}`); expect(await r.text()).not.toContain("Test Org") }
  for (const old of ["/staff", "/admin", "/analytics"]) { await page.goto(old); await expect(page).toHaveURL(/\/customer$/) }
})

test("branch manager sees only the assigned branch", async ({ page }) => {
  const o = await org()
  const [b] = await admin<{ id: string }>("insert into branches (organization_id, name) values ($1, 'Secret branch') returning id", [o.id])
  await loginAs(page, await member(o.id, "manager", o.branch.id), "Branch Manager")
  await expect(page.getByRole("heading", { name: "Branch dashboard" })).toBeVisible()
  for (const path of [`settings?branch=${b.id}`, "team", "reports", "counter"]) { await page.goto(`/o/${o.slug}/${path}`); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expect(page.getByText("Secret branch")).toHaveCount(0) }
  await page.goto(`/o/${o.slug}/settings`)
  await page.getByLabel("Announcement").fill("Bring your card")
  await page.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Changes saved")).toBeVisible()
  expect(await admin("select announcement from branches where id = $1", [o.branch.id])).toEqual([{ announcement: "Bring your card" }])
})

test("super admin manages the platform, and suspensions work and are logged", async ({ page }) => {
  const o = await org(), boss = await user("Boss"), target = await user(`Target ${o.slug}`)
  await admin("update organizations set name = $1 where id = $2", [`Org ${o.slug}`, o.id])
  await admin("insert into platform_admins values ($1)", [boss])
  await loginAs(page, boss, "Super Admin")
  await expect(page.getByRole("heading", { name: "QueueAI platform dashboard" })).toBeVisible()
  await page.getByRole("button", { name: `Suspend Org ${o.slug}` }).click()
  await page.getByLabel("Reason").fill("Reported misuse")
  await page.getByRole("dialog").getByRole("button", { name: "Suspend", exact: true }).click()
  await expect(page.getByRole("button", { name: `Reactivate Org ${o.slug}` })).toBeVisible()
  await page.goto(`/platform?tab=users&q=${o.slug}`)
  await page.getByRole("button", { name: `Suspend Target ${o.slug}` }).click()
  await page.getByLabel("Reason").fill("Stolen account")
  await page.getByRole("dialog").getByRole("button", { name: "Suspend", exact: true }).click()
  await expect(page.getByRole("button", { name: `Reactivate Target ${o.slug}` })).toBeVisible()
  expect(await admin("select status from profiles where id = $1", [target])).toEqual([{ status: "suspended" }])
  await page.goto("/platform?tab=audit")
  await expect(page.getByText("Reason: Stolen account").first()).toBeVisible()
  for (const t of ["health", "settings"]) { await page.goto(`/platform?tab=${t}`); await expect(page.getByRole("main")).toContainText(t === "health" ? "Database reply time" : "Allow new organizations") }
  // The workspace itself stays closed to platform staff.
  await page.goto(`/o/${o.slug}/dashboard`)
  await expect(page.getByText("Organization owner dashboard")).toHaveCount(0)
})

test("owner limits one admin and changes roles", async ({ page }) => {
  const o = await org(), a = await member(o.id, "admin")
  await loginAs(page, o.owner, "Organization Admin")
  await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/team`)
  await page.getByRole("button", { name: "Change role of admin" }).click()
  const d = page.getByRole("dialog")
  await d.getByText("Limit permissions").click()
  await d.getByLabel("Change organization settings and priority groups").uncheck()
  await d.getByRole("button", { name: "Save changes" }).click()
  await expect(page.getByText("Limited")).toBeVisible()
  expect(await admin("select withheld from organization_memberships where user_id = $1", [a])).toEqual([{ withheld: ["organization.manage"] }])
})
