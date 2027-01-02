"use client"
import { Plus, Trash2 } from "lucide-react"
import { useState } from "react"
import { createWorkspace } from "@/app/actions/account"
import { INDUSTRIES, templatesFor } from "@/lib/templates"
import type { Registration } from "@/lib/types"
import { OrganizationFields } from "./auth-forms"
import { ActionForm } from "./client"
import { Button, Field, Input, Select } from "./ui"

type Row = { key: number; name: string; prefix: string; minutes: number | string; appointments?: boolean }
const rows = (list: Omit<Row, "key">[]) => list.map((s, i) => ({ ...s, key: i }))
/** First setup. Starts from an example for the industry, and everything can be changed. */
export function OnboardingForm({ pending, countries }: { pending: Registration | null; countries: (readonly [string, string])[] }) {
  const [industry, setIndustry] = useState(pending?.industry ?? "other")
  const options = templatesFor(industry)
  const [template, setTemplate] = useState(options[0][0])
  const [list, setList] = useState<Row[]>(rows(options[0][1].services))
  const load = (ind: string, key?: string) => { const all = templatesFor(ind), t = all.find(([k]) => k === key) ?? all[0]; setIndustry(ind); setTemplate(t[0]); setList(rows(t[1].services)) }
  const edit = (key: number, v: Partial<Row>) => setList((l) => l.map((r) => (r.key === key ? { ...r, ...v } : r)))
  return (
    <ActionForm submit="Create workspace" wide className="space-y-6" action={(f) => {
      f.set("timezone", Intl.DateTimeFormat().resolvedOptions().timeZone)
      f.set("services", JSON.stringify(list.map((s) => ({ name: s.name, prefix: s.prefix, minutes: s.minutes, appointments: s.appointments }))))
      return createWorkspace(!!pending, f)
    }}>
      {pending ? <dl className="grid gap-x-6 gap-y-2 rounded-control bg-sunken p-4 sm:grid-cols-2"><div><dt className="text-sm text-soft">Organization</dt><dd className="font-semibold">{pending.name}</dd></div><div><dt className="text-sm text-soft">Industry</dt><dd className="font-semibold">{INDUSTRIES[pending.industry as keyof typeof INDUSTRIES] ?? "Other"}</dd></div></dl>
        : <div onChange={(e) => { const t = e.target as unknown as HTMLSelectElement; if (t.name === "industry") load(t.value) }}><OrganizationFields countries={countries} /></div>}
      <fieldset><legend className="text-lg font-bold">Your services</legend><p className="mb-3 text-soft">Each service has its own queue. The prefix starts every ticket number, such as A-001. You can change all of this later.</p>
        {options.length > 1 && <Field label="Start from" className="mb-4"><Select value={template} onChange={(e) => load(industry, e.target.value)}>{options.map(([k, t]) => <option key={k} value={k}>{t.label}</option>)}</Select></Field>}
        <ul className="space-y-3">{list.map((s, i) => <li key={s.key} className="grid grid-cols-[4.5rem_1fr_2.75rem] items-end gap-2 sm:grid-cols-[1fr_5rem_7rem_2.75rem]">
          <Field label={i ? `Service ${i + 1}` : "Service"} className="col-span-3 sm:col-span-1"><Input value={s.name} onChange={(e) => edit(s.key, { name: e.target.value })} required maxLength={80} /></Field>
          <Field label="Prefix"><Input value={s.prefix} onChange={(e) => edit(s.key, { prefix: e.target.value.toUpperCase() })} required maxLength={4} pattern="[A-Z0-9]{1,4}" title="1 to 4 letters or numbers" /></Field>
          <Field label="Minutes each"><Input type="number" min={1} max={480} value={s.minutes} onChange={(e) => edit(s.key, { minutes: e.target.value })} required /></Field>
          <Button variant="quiet" aria-label={`Remove ${s.name || "service"}`} disabled={list.length === 1} onClick={() => setList((l) => l.filter((r) => r.key !== s.key))} className="px-0"><Trash2 className="size-5" aria-hidden /></Button></li>)}</ul>
        {list.length < 20 && <Button variant="secondary" size="sm" className="mt-3" onClick={() => setList((l) => [...l, { key: Math.max(...l.map((r) => r.key)) + 1, name: "", prefix: "", minutes: 5 }])}><Plus className="size-4" aria-hidden />Add service</Button>}</fieldset>
    </ActionForm>
  )
}
