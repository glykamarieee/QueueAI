import { requireSection } from "@/lib/auth"
import { csv } from "@/lib/format"
import { loadReport } from "@/lib/report"
/** Totals only, no customer details. */
export async function GET(request: Request, { params }: RouteContext<"/o/[slug]/reports/export">) {
  const m = await requireSection((await params).slug, "reports")
  const { data: d, from, to } = await loadReport(m, Object.fromEntries(new URL(request.url).searchParams))
  const min = (s: number | null) => (s == null ? "" : Number((s / 60).toFixed(1)))
  const group = (kind: string, rows: typeof d.by_service) => rows.map((x) => [kind, x.name, x.joined, x.completed, x.no_show, min(x.wait), min(x.service)])
  const body = csv([["Group", "Name", "Joined", "Served", "No-shows", "Average wait (min)", "Average service (min)"], ["Total", `${from} to ${to}`, d.joined, d.completed, d.no_show, min(d.wait_avg), min(d.service_avg)],
    ...group("Service", d.by_service), ...group("Branch", d.by_branch), ...d.by_day.map((x) => ["Day", x.day, x.joined, x.completed, "", min(x.wait), ""])])
  return new Response("\ufeff" + body, { headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="queueai-${from}-${to}.csv"`, "cache-control": "no-store" } })
}
