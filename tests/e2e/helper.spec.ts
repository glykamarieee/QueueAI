import AxeBuilder from "@axe-core/playwright"
import { expect, test } from "@playwright/test"
import { rpc } from "../db/helpers"
import { admin, loginAs, org } from "./helpers"

const open = "Ask Puddle for help"
test("the helper answers, admits what it does not know, and can be closed or hidden", async ({ page }, info) => {
  const errors: string[] = []; page.on("pageerror", (e) => errors.push(e.message)); page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()) })
  await page.goto("/explore")
  await page.getByRole("button", { name: open }).click()
  const chat = page.getByRole("dialog", { name: "Puddle, the Ducq helper" }), box = chat.getByLabel("Your question")
  await expect(box).toBeFocused()
  await chat.getByRole("button", { name: "How do I get alerts?" }).click()
  await expect(chat.getByText("Getting alerts")).toBeVisible()
  await page.waitForTimeout(700); await page.screenshot({ path: `test-results/shots/helper-${info.project.name}.png` })
  const scan = await new AxeBuilder({ page }).include("[role=dialog]").withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()
  expect(scan.violations.map((v) => `${v.id}: ${v.nodes[0].target}`)).toEqual([])
  await box.fill("What is the capital of France?"); await box.press("Enter")
  await expect(chat.getByText("I do not know that one.")).toBeVisible(); await expect(box).toHaveValue("")
  await box.press("Escape"); await expect(chat).toHaveCount(0); await expect(page.getByRole("button", { name: open })).toBeFocused()
  await page.getByRole("button", { name: open }).click(); await chat.getByRole("button", { name: "Hide the help button for now" }).click()
  await expect(page.getByRole("button", { name: open })).toHaveCount(0)
  await page.reload(); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expect(page.getByRole("button", { name: open })).toHaveCount(0)
  expect(errors).toEqual([])
})

test("at a place it reads public documents only, and in a workspace it knows the queues", async ({ page }) => {
  const o = await org()
  for (const [title, text, visible] of [["Requirements", "Bring one valid passport or national identity card.", true], ["Staff notes", "The safe passport copier code is kept in the blue drawer.", false]] as const) await rpc(o.owner, "save_document", { p_org: o.id, p_title: title, p_source: "text", p_public: visible, p_chunks: [text] })
  await page.goto(`/j/${o.service.join_code}`)
  await page.getByRole("button", { name: open }).click()
  const chat = page.getByRole("dialog", { name: "Puddle, the Ducq helper" }), box = chat.getByLabel("Your question")
  await box.fill("Which passport do I bring?"); await box.press("Enter")
  await expect(chat.getByText("Bring one valid passport")).toBeVisible(); await expect(chat.getByText("blue drawer")).toHaveCount(0)
  await box.fill("how do I get alerts"); await box.press("Enter"); await expect(chat.getByText("Getting alerts")).toBeVisible()
  await admin("delete from business_hours where branch_id = $1", [o.branch.id])
  await loginAs(page, o.owner, "Organization Admin"); await expect(page).toHaveURL(/dashboard/)
  await page.getByRole("button", { name: open }).click()
  await chat.getByRole("button", { name: "Who is waiting now?" }).click()
  await expect(chat.getByText("Read from your live queue data just now.")).toBeVisible()
})
