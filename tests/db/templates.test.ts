import { expect, it } from "vitest"
import { INDUSTRIES, TEMPLATES, templatesFor } from "@/lib/templates"
import { admin, join, rpc, user } from "./helpers"

it.each(Object.entries(TEMPLATES))("the %s template creates a workspace people can join", async (_, t) => {
  const slug = await rpc<string>(await user("Owner"), "create_organization", { p_name: t.label, p_industry: t.industry, p_timezone: "Asia/Manila", p_branch: "Main", p_services: JSON.stringify(t.services) })
  await admin("delete from business_hours where branch_id in (select b.id from branches b join organizations o on o.id = b.organization_id where o.slug = $1)", [slug])
  const made = await admin<{ name: string; prefix: string; join_code: string; appointments_enabled: boolean }>("select s.* from services s join organizations o on o.id = s.organization_id where o.slug = $1", [slug])
  expect(made.map((s) => [s.name, s.prefix, s.appointments_enabled]).sort()).toEqual(t.services.map((s) => [s.name, s.prefix, !!s.appointments]).sort())
  for (const s of made) expect((await join(s.join_code)).label).toBe(`${s.prefix}-001`)
})
it("every industry offers at least one template", () => { for (const i of Object.keys(INDUSTRIES)) expect(templatesFor(i).length, i).toBeGreaterThan(0) })
