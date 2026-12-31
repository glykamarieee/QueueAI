import { redirect } from "next/navigation"
import { getMemberships } from "@/lib/auth"
import { canOpen } from "@/lib/roles"
/** Old address. Opens the matching workspace page only for people whose role allows it. */
export async function GET() {
  const m = (await getMemberships()).filter((x) => canOpen(x, "settings"))
  redirect(m.length === 1 ? `/o/${m[0].organization.slug}/settings` : "/start")
}
