import { dateTime } from "@/lib/format"
import { Empty, Table } from "./ui"
export type Log = { id: number; actor_id: string | null; action: string; entity: string; details: Record<string, unknown>; created_at: string }
const words = (s: string) => { const t = s.replaceAll("_", " "); return t[0].toUpperCase() + t.slice(1) }
const brief = (d: Record<string, unknown>) => Object.entries(d).filter(([, v]) => ["string", "number", "boolean"].includes(typeof v)).slice(0, 4).map(([k, v]) => `${words(k)}: ${v}`).join(", ")
export const LogTable = ({ rows, names, timeZone }: { rows: Log[]; names: Record<string, string>; timeZone?: string }) => rows.length ? <Table label="Activity log" head={["When", "Who", "What", "Details"]}>{rows.map((r) => <tr key={r.id}><td className="whitespace-nowrap">{dateTime(r.created_at, timeZone)}</td><td>{r.actor_id ? names[r.actor_id] ?? "Team member" : "System"}</td><td>{words(r.action)} <span className="text-soft">{r.entity.replaceAll("_", " ")}</span></td><td className="max-w-md break-words text-sm text-soft">{brief(r.details)}</td></tr>)}</Table> : <Empty title="No activity yet" />
