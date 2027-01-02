import type { Metadata } from "next"
import { notFound } from "next/navigation"
import { Poster, type PosterItem } from "@/components/poster"
import { requireSection } from "@/lib/auth"
import { getSetup } from "@/lib/data"
export const metadata: Metadata = { title: "QR poster" }
/** A page to print and hang at the entrance or a desk. */
export default async function PosterPage({ params, searchParams }: PageProps<"/poster/[slug]">) {
  const [{ slug }, q] = await Promise.all([params, searchParams])
  const m = await requireSection(slug, "settings"), { branches, services } = await getSetup(m)
  const open = branches.filter((b) => b.is_active), where = (id: string) => (open.length > 1 ? `, ${open.find((b) => b.id === id)?.name}` : "")
  const items: PosterItem[] = [
    ...open.map((b) => ({ id: b.id, name: `Branch: ${b.name}`, path: `/b/${b.join_code}`, heading: "Scan to join the queue", steps: ["Scan the code with your phone camera", "Choose a service", "Come back when it is almost your turn"] })),
    ...services.filter((s) => s.is_active && open.some((b) => b.id === s.branch_id)).map((s) => ({ id: s.id, name: `Service: ${s.name}${where(s.branch_id)}`, path: `/j/${s.join_code}`, heading: s.name, steps: ["Scan the code with your phone camera", "Get your ticket", "Come back when it is almost your turn"] })),
    ...(m.organization.is_public && !m.branch_id ? [{ id: "organization", name: "Whole organization", path: `/explore?q=${encodeURIComponent(m.organization.name)}`, heading: "Find us and join a queue", steps: ["Scan the code with your phone camera", "Choose a branch and service", "Come back when it is almost your turn"] }] : []),
  ]
  const current = items.find((i) => i.id === q.for) ?? items[0]
  if (!current) notFound()
  return <Poster organization={m.organization.name} items={items} current={current} back={`/o/${slug}/settings`} />
}
