import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { loginAs, member, org } from "./helpers"

test("owner adds documents, customers get public answers only, staff can ask too", async ({ page, browser }) => {
  test.setTimeout(90_000)
  const o = await org(), staff = await member(o.id, "staff", o.branch.id)
  const guest = await (await browser.newContext({ viewport: page.viewportSize() })).newPage()
  await guest.goto(`/b/${o.branch.join_code}`)
  await expect(guest.getByRole("heading", { name: "Services" })).toBeVisible()
  await expect(guest.getByRole("heading", { name: "Ask a question" })).toHaveCount(0)

  await loginAs(page, o.owner, "Organization Admin")
  await expect(page).toHaveURL(/dashboard/)
  await page.goto(`/o/${o.slug}/knowledge`)
  const add = async (title: string, open: boolean) => { await page.getByRole("button", { name: "Add document" }).first().click(); const d = page.getByRole("dialog"); await d.getByLabel("Title").fill(title); if (open) await d.getByLabel("Customers can see this").check(); return d }
  let d = await add("Requirements", true)
  await d.getByRole("button", { name: "Add document" }).click()
  await expect(d.getByRole("alert")).toHaveText("Choose a file or paste some text.")
  await d.locator("input[type=file]").setInputFiles({ name: "photo.pdf", mimeType: "application/pdf", buffer: Buffer.from("not a pdf") })
  await d.getByRole("button", { name: "Add document" }).click()
  await expect(d.getByRole("alert")).toHaveText("Use a PDF, Word (.docx) or text file.")
  await d.locator("input[type=file]").setInputFiles({ name: "requirements.txt", mimeType: "text/plain", buffer: Buffer.from("Bring one valid government ID and your appointment slip.") })
  await d.getByRole("button", { name: "Add document" }).click()
  await expect(page.getByRole("heading", { name: "Requirements" })).toBeVisible()
  d = await add("Team notes", false)
  await d.getByLabel("Or paste text").fill("The ID scanner code is 4471.")
  await d.getByRole("button", { name: "Add document" }).click()
  await expect(page.getByRole("heading", { name: "Team notes" })).toBeVisible()
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)

  await guest.reload()
  await guest.getByLabel("Your question").fill("What ID should I bring?")
  await guest.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(guest.getByText("Bring one valid government ID")).toBeVisible()
  await expect(guest.getByText("4471")).toHaveCount(0)
  await expect(guest.getByText("Team notes")).toHaveCount(0)
  // Nothing in the document says "identification" or "card", so only its meaning can match.
  await expect(page.getByText("Search by meaning is ready.")).toBeVisible()
  await guest.getByLabel("Your question").fill("identification card")
  await guest.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(guest.getByText("identification card", { exact: true })).toBeVisible(); await expect(guest.getByText("Bring one valid government ID")).toBeVisible()
  await guest.getByLabel("Your question").fill("Helicopter")
  await guest.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(guest.getByText("Nothing about this was found")).toBeVisible()
  expect((await new AxeBuilder({ page: guest }).withTags(["wcag2a", "wcag2aa"]).analyze()).violations).toEqual([])

  await loginAs(guest, staff, "Staff")
  await guest.getByRole("button", { name: "Ask the assistant" }).click()
  await guest.getByLabel("Your question").fill("scanner code")
  await guest.getByRole("button", { name: "Ask", exact: true }).click()
  await expect(guest.getByText("4471")).toBeVisible()

  await page.getByRole("button", { name: "Delete Requirements" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Delete" }).click()
  await expect(page.getByRole("heading", { name: "Requirements" })).toHaveCount(0)
})
