import { expect, test } from "vitest"
import { admin, as, user } from "./helpers"

test("a new account has not seen the welcome, and only its owner can change that", async () => {
  const [me, other] = [await user("New", true), await user("Other", true)]
  expect(await as(me, "select welcome, guide from profiles")).toEqual([{ welcome: null, guide: null }])
  await as(me, "update profiles set welcome = 'skipped', guide = 'done' where id = $1", [me])
  await as(me, "update profiles set welcome = 'done' where id = $1", [other])
  await expect(as(null, "update profiles set welcome = 'done'")).rejects.toThrow()
  await expect(as(me, "update profiles set welcome = 'later' where id = $1", [me])).rejects.toThrow()
  await expect(as(me, "update profiles set status = 'active' where id = $1", [me])).rejects.toThrow()
  expect(await admin("select welcome, guide from profiles where id = any($1) order by welcome nulls last", [[me, other]])).toEqual([{ welcome: "skipped", guide: "done" }, { welcome: null, guide: null }])
})
