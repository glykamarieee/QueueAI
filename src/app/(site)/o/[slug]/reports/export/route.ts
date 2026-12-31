import { requireSection } from "@/lib/auth"
import { csv } from "@/lib/format"
import { loadReport } from "@/lib/report"
import { xlsx } from "@/lib/xlsx"
/** Totals only, no customer details. */
export async function GET(request: Request, { params }: RouteContext<"/o/[slug]/reports/export">) {
  const m = await requireSection((await params).slug, "reports"), q = Object.fromEntries(new URL(request.url).searchParams)
  const { data: d, from, to } = await loadReport(m, q)
  const min = (s: number | null) => (s == null ? "" : Number((s / 60).toFixed(1)))
  const group = (rows: typeof d.by_service) => rows.map((x) => [x.name, x.joined, x.completed, x.no_show, min(x.wait), min(x.service)])
  const total = [`${from} to ${to}`, d.joined, d.completed, d.no_show, min(d.wait_avg), min(d.service_avg)], days = d.by_day.map((x) => [x.day, x.joined, x.completed, "", min(x.wait), ""])
  const head = ["Name", "Joined", "Served", "No-shows", "Average wait (min)", "Average service (min)"], excel = q.format === "xlsx"
  const body = excel
    ? xlsx([{ name: "Total", rows: [head, total] }, { name: "Services", rows: [head, ...group(d.by_service)] }, { name: "Branches", rows: [head, ...group(d.by_branch)] }, { name: "Days", rows: [head, ...days] }])
    : "\ufeff" + csv([["Group", ...head], ["Total", ...total], ...group(d.by_service).map((r) => ["Service", ...r]), ...group(d.by_branch).map((r) => ["Branch", ...r]), ...days.map((r) => ["Day", ...r])])
  return new Response(body, { headers: { "content-type": excel ? "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : "text/csv; charset=utf-8", "content-disposition": `attachment; filename="queueai-${from}-${to}.${excel ? "xlsx" : "csv"}"`, "cache-control": "no-store" } })
}
