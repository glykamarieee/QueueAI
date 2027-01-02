import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { join } from "../db/helpers"
import { APP } from "../../src/lib/app"
import { admin, loginAs, org, user } from "./helpers"

test("the installed app opens the right page and the site vouches for it", async ({ page, request }) => {
  const links = await request.get("/.well-known/assetlinks.json", { maxRedirects: 0 })
  expect(links.status()).toBe(200)
  expect(links.headers()["content-type"]).toContain("application/json")
  const id = /applicationId = "(.+)"/.exec(readFileSync("android/app/build.gradle", "utf8"))![1]
  expect((await links.json())[0].target.package_name).toBe(id)
  const manifest = await (await request.get("/manifest.webmanifest")).json()
  expect(manifest.start_url).toBe("/app")
  // Signed out: the welcome. Signed in: your own place.
  await page.goto("/app"); await expect(page).toHaveURL(/\/intro$/)
  await loginAs(page, await user("App person")); await expect(page).toHaveURL(/\/customer$/)
  await page.goto("/app"); await expect(page).toHaveURL(/\/customer$/)
})

test("the app can be downloaded, and is offered on Android once someone has a ticket", async ({ page, request, browser, baseURL }) => {
  await page.goto("/"); await expect(page.locator(`a[href="${APP.file}"]`).first()).toBeVisible()
  const apk = await request.get(APP.file), body = await apk.body()
  expect(apk.headers()["content-type"]).toBe("application/vnd.android.package-archive")
  expect(body.subarray(0, 2).toString()).toBe("PK"); expect(Math.abs(body.length / 1000 - parseInt(APP.size))).toBeLessThan(10)
  expect(readFileSync("android/app/build.gradle", "utf8")).toContain(`versionName = "${APP.version}"`)

  const o = await org(), { token } = await join(o.service.join_code)
  const open = async (userAgent: string) => { const p = await (await browser.newContext({ baseURL, userAgent })).newPage(); await p.goto(`/t/${token}`); await expect(p.getByRole("heading", { name: "Show or share this ticket" })).toBeVisible(); return p }
  const android = await open("Mozilla/5.0 (Linux; Android 16; Pixel 9) AppleWebKit/537.36 Chrome/140.0.0.0 Mobile Safari/537.36"), offer = android.getByRole("heading", { name: "Get the app for next time" })
  await expect(offer).toBeVisible(); await android.getByRole("button", { name: "Close app offer" }).click(); await expect(offer).toHaveCount(0)
  await android.reload(); await expect(android.getByRole("heading", { name: "Show or share this ticket" })).toBeVisible(); await expect(offer).toHaveCount(0)
  const other = await open("Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1")
  await expect(other.getByRole("heading", { name: "Get the app for next time" })).toHaveCount(0)
})

test("the app starts with the welcome once, then its own start screen and guide", async ({ page }) => {
  await page.goto("/app"); await expect(page.getByRole("heading", { level: 1 })).toHaveText(/Take a ticket from anywhere/)
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "Next" }).click()
  await page.getByRole("button", { name: "Show me around" }).click(); await expect(page).toHaveURL(/\/hello$/)
  const card = page.getByRole("dialog")
  for (const title of ["Scan to join", "Or find a place", "Try a practice ticket", "An account is optional"]) { await expect(card.getByRole("heading", { name: title })).toBeVisible(); await card.getByRole("button", { name: /^(Next|Finish)$/ }).click() }
  await expect(card.getByRole("heading", { name: "You are ready" })).toBeVisible(); await card.getByRole("button", { name: "Close" }).click()
  await page.goto("/app"); await expect(page).toHaveURL(/\/hello$/)
  await page.getByRole("button", { name: /^Scan a code/ }).click(); await expect(page.getByRole("dialog", { name: "Scan to join" })).toBeVisible(); await page.keyboard.press("Escape")
  await page.getByRole("link", { name: /^Find a place/ }).click(); await expect(page).toHaveURL(/\/explore$/)
  // A new customer who saw the welcome in the app does not see it again after signing in.
  await loginAs(page, await user("App person", true)); await expect(page).toHaveURL(/\/customer$/)
})

test("the start screen leads back to an open ticket, and forgets it when it ends", async ({ page }) => {
  const o = await org(), { token, label } = await join(o.service.join_code)
  await page.goto("/hello"); await expect(page.getByRole("link", { name: /Back to your ticket/ })).toHaveCount(0)
  await page.goto(`/t/${token}`); await expect(page.getByRole("heading", { name: "Show or share this ticket" })).toBeVisible()
  await page.goto("/hello"); const back = page.getByRole("link", { name: /Back to your ticket/ }); await expect(back).toContainText(label)
  await back.click(); await expect(page).toHaveURL(new RegExp(token))
  await admin("update tickets set status = 'cancelled' where access_token = $1", [token]); await page.reload()
  await expect(page.getByText("Ticket cancelled").first()).toBeVisible()
  await page.goto("/hello"); await expect(page.getByRole("heading", { level: 1 })).toBeVisible(); await expect(page.getByRole("link", { name: /Back to your ticket/ })).toHaveCount(0)
})
