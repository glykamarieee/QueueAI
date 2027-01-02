"use client"
import { useRouter } from "next/navigation"
import { dateTime } from "@/lib/format"
import { attempt } from "@/lib/supabase/client"
import type { MyAppointment } from "@/lib/types"
import { ActionButton } from "./client"
import { ButtonLink } from "./ui"
export function AppointmentCard({ a }: { a: MyAppointment }) {
  const router = useRouter()
  return <li className="rounded-panel border border-line/70 bg-surface shadow-lift p-5"><p className="text-lg font-bold">{dateTime(a.starts_at, a.timezone)}</p><p>{a.service}</p><p className="text-sm text-soft">{a.organization}, {a.branch}</p>
    <div className="mt-4 flex flex-wrap gap-2">
      {a.can_check_in && <ActionButton size="sm" action={async () => { const r = await attempt("check_in_appointment", { p_id: a.id }, "Checked in"); if (r.ok && r.value) router.push(`/t/${r.value}`); return r }}>Check in</ActionButton>}
      {a.can_change ? <><ButtonLink size="sm" variant="secondary" href={`/book/${a.service_code}?move=${a.id}`}>Change time</ButtonLink>
        <ActionButton size="sm" variant="danger" onDone={() => router.refresh()} action={() => attempt("change_appointment", { p_id: a.id }, "Appointment cancelled")} confirm={{ title: "Cancel this appointment?", body: `${a.service}, ${dateTime(a.starts_at, a.timezone)}. The time becomes free for someone else.`, yes: "Cancel appointment" }}>Cancel</ActionButton></> : !a.can_check_in && <p className="text-sm text-soft">Too late to change online. Contact the branch.</p>}
    </div></li>
}
