import { expect, test } from "@playwright/test"
import { address, admin, credentials, fillPerson, login, mailLink, member, org, user, pastWelcome } from "./helpers"

test("owner registers an organization, invites staff, and the staff member starts serving", async ({ page, browser, isMobile }) => {
  test.setTimeout(90_000)
  const owner = address("owner"), staff = address("staff"), name = `Riverside Clinic ${owner.slice(6, 14)}`
  await page.goto("/signup/organization")
  await fillPerson(page, owner, "Work Email")
  await page.getByLabel("Organization Name").fill(name)
  await page.getByLabel("Industry Type").selectOption("healthcare")
  await page.getByLabel("Contact Number").fill("+63 2 8123 4567")
  await page.getByLabel("Country").selectOption("PH")
  await page.getByLabel("Organization Address").fill("1 River Road, Manila")
  await page.getByRole("button", { name: "Register Organization" }).click()
  await expect(page.getByRole("heading", { name: "Check your email" })).toBeVisible()
  expect(await admin("select 1 from organizations where name = $1", [name])).toHaveLength(0)
  await page.goto(await mailLink(owner))
  await expect(page.getByRole("heading", { name: `Finish setting up ${name}` })).toBeVisible()
  await page.getByLabel("Start from").selectOption({ label: "Clinic" })
  await page.getByRole("button", { name: "Create workspace" }).click()
  await pastWelcome(page)
  await expect(page.getByRole("heading", { name: "Organization owner dashboard" })).toBeVisible()
  await expect(page.getByText("Your workspace is ready")).toBeVisible()
  const slug = page.url().split("/")[4]
  expect((await admin("select o.status from organizations o join organization_memberships m on m.organization_id = o.id join profiles p on p.id = m.user_id where o.slug = $1 and m.role = 'owner' and p.email = $2", [slug, owner]))).toHaveLength(1)
  await page.goto("/platform")
  await expect(page.getByText("QueueAI platform dashboard")).toHaveCount(0)

  await page.goto(`/o/${slug}/team`)
  await page.getByRole("button", { name: "Invite Employee" }).click()
  const dialog = page.getByRole("dialog")
  await dialog.getByLabel("Employee email").fill(staff)
  await dialog.locator("select[name=branch]").selectOption({ label: "Main branch" })
  await dialog.getByRole("button", { name: "Create invitation" }).click()
  const link = await dialog.getByLabel("Invitation link").inputValue()
  await dialog.getByRole("button", { name: "Copy link" }).waitFor()

  // The employee uses another browser.
  const context = await browser.newContext({ viewport: page.viewportSize() }), p = await context.newPage()
  await p.goto(link)
  await expect(p.getByRole("heading", { name: `Join ${name}` })).toBeVisible()
  await expect(p.getByLabel("Email")).toHaveValue(staff)
  await expect(p.getByLabel("Role")).toHaveCount(0)
  await fillPerson(p, null)
  await p.getByRole("button", { name: "Create Account" }).click()
  await expect(p.getByRole("heading", { name: "Check your email" })).toBeVisible() // the link needs what this reply stores
  await p.goto(await mailLink(staff))
  await p.getByRole("button", { name: "Accept invitation" }).click()
  await pastWelcome(p)
  await expect(p.getByRole("heading", { name: "Staff dashboard" })).toBeVisible()
  await expect(p.getByRole("navigation", { name: "Workspace" }).getByRole("link")).toHaveText(["Counter"])

  // The day begins: open a counter, add a walk-in, serve them.
  await admin("delete from business_hours h using branches b, organizations o where b.id = h.branch_id and o.id = b.organization_id and o.slug = $1", [slug])
  await p.getByRole("button", { name: "Counter 1" }).click()
  await p.getByRole("button", { name: "Add walk-in" }).click()
  await p.getByRole("dialog").getByLabel("Name (optional)").fill("Ben")
  await p.getByRole("dialog").getByRole("button", { name: "Add to queue" }).click()
  await p.getByRole("button", { name: "Call next customer" }).click()
  await p.getByRole("button", { name: "Start service" }).click()
  await p.getByRole("button", { name: "Complete service" }).click()
  await expect(p.getByText("Nobody is waiting for this counter.")).toBeVisible()
  // The link cannot be used twice.
  await p.goto(link)
  await expect(p.getByRole("heading", { name: "This invitation no longer works" })).toBeVisible()
  await context.close()
  await page.reload()
  await expect(page.getByRole("region", { name: "Invitations" }).getByText("Accepted")).toBeVisible()
  if (isMobile) expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0)
})

test("revoked, expired and other people's invitations are refused", async ({ page }) => {
  const o = await org()
  await login(page, await credentials(o.owner), "Organization Admin")
  await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/team`)
  const links: string[] = []
  for (const email of [address("a"), address("b"), address("c")]) {
    await page.getByRole("button", { name: "Invite Employee" }).click()
    const d = page.getByRole("dialog")
    await d.getByLabel("Employee email").fill(email)
    await d.getByRole("button", { name: "Create invitation" }).click()
    links.push(await d.getByLabel("Invitation link").inputValue())
    await d.getByText("Done").click()
    if (links.length === 1) {
      await page.getByRole("button", { name: `Revoke invitation for ${email}` }).click()
      await page.getByRole("dialog").getByRole("button", { name: "Revoke", exact: true }).click()
      await expect(page.getByRole("region", { name: "Invitations" }).getByText("Revoked")).toBeVisible()
    }
    if (links.length === 2) await admin("update invitations set expires_at = now() - interval '1 minute' where email = $1", [email])
  }
  await page.goto(links[2])
  await expect(page.getByText("but you are signed in as")).toBeVisible()
  await expect(page.getByRole("button", { name: "Accept invitation" })).toHaveCount(0)
  for (const l of links.slice(0, 2)) { await page.goto(l); await expect(page.getByRole("heading", { name: "This invitation no longer works" })).toBeVisible() }
})

test("several memberships: choose one, and see only your own", async ({ page }) => {
  const [a, b, c] = [await org(), await org(), await org()], id = await member(a.id, "manager")
  await admin("insert into organization_memberships (organization_id, user_id, role) values ($1, $2, 'analyst')", [b.id, id])
  for (const [o, n] of [[a, "Alpha"], [b, "Beta"], [c, "Gamma"]] as const) await admin("update organizations set name = $1 where id = $2", [`${n} ${o.slug}`, o.id])
  await login(page, await credentials(id), "Organization Admin")
  await expect(page.getByText("does not have the Organization Admin role")).toBeVisible()
  const list = page.getByRole("main").getByRole("listitem")
  await expect(list).toHaveCount(3)
  await expect(page.getByText("Gamma")).toHaveCount(0)
  await list.filter({ hasText: "Beta" }).getByRole("link").click()
  await expect(page.getByRole("heading", { name: "Analytics dashboard" })).toBeVisible()
  await page.goto("/start?as=manager")
  await expect(page).toHaveURL(new RegExp(`/o/${a.slug}/dashboard`))
  expect(await user()).toBeTruthy()
})
