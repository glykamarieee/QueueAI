import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { join } from "../db/helpers"
import { APP } from "../../src/lib/app"
import { loginAs, org, user } from "./helpers"

test("the installed app opens the right page and the site vouches for it", async ({ page, request }) => {
  const links = await request.get("/.well-known/assetlinks.json", { maxRedirects: 0 })
  expect(links.status()).toBe(200)
  expect(links.headers()["content-type"]).toContain("application/json")
  const id = /applicationId = "(.+)"/.exec(readFileSync("android/app/build.gradle", "utf8"))![1]
  expect((await links.json())[0].target.package_name).toBe(id)
  const manifest = await (await request.get("/manifest.webmanifest")).json()
  expect(manifest.start_url).toBe("/app")
  // Signed out: the home page, where no account is needed. Signed in: your own place.
  await page.goto("/app"); await expect(page).toHaveURL(/:\d+\/$/)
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
