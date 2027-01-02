import { readFileSync } from "node:fs"
import { expect, test } from "@playwright/test"
import { loginAs, user } from "./helpers"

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
