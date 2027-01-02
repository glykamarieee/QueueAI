import { expect, type Page } from "@playwright/test"
import { randomUUID, scryptSync } from "node:crypto"
import { admin, member, org, user } from "../db/helpers"
/** Same as in scripts/stack.mjs. */
const hash = (password: string) => scryptSync(password, "local", 32).toString("hex")
export { admin, member, org, user }
export const PASSWORD = "Test-pass-123"
export const address = (name = "person") => `${name}-${randomUUID().slice(0, 8)}@example.test`

/** Latest email the app sent to an address. */
export async function mailLink(to: string): Promise<string> {
  let link = ""
  await expect.poll(async () => { const all = (await (await fetch("http://localhost:54341/test/outbox")).json()) as { to: string; link: string }[]; link = all.filter((m) => m.to === to).at(-1)?.link ?? ""; return link }).not.toBe("")
  return link
}
/** New people see the welcome once. Most tests only need to get past it. */
export async function pastWelcome(page: Page) {
  await expect(page).toHaveURL(/\/welcome/)
  await page.getByRole("button", { name: "Skip", exact: true }).click()
}
/** Gives a user made directly in the database a password, and returns their email. */
export async function credentials(id: string) { return (await admin<{ email: string }>("update auth.users set password = $1 where id = $2 returning email", [hash(PASSWORD), id]))[0].email }
export async function login(page: Page, email: string, role = "Customer", path = "/login") {
  await page.goto(path)
  await page.getByLabel("Account Role").selectOption({ label: role })
  await page.getByLabel("Email").fill(email)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await page.getByRole("button", { name: "Sign In", exact: true }).click()
}
export const loginAs = async (page: Page, id: string, role?: string, path?: string) => login(page, await credentials(id), role, path)
export async function fillPerson(page: Page, email: string | null, emailLabel = "Email") {
  await page.getByLabel("First Name").fill("Ana")
  await page.getByLabel("Last Name").fill("Reyes")
  if (email) await page.getByLabel(emailLabel).fill(email)
  await page.getByLabel("Password", { exact: true }).fill(PASSWORD)
  await page.getByLabel("Confirm Password", { exact: true }).fill(PASSWORD)
}
