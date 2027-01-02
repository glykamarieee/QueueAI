"use client"
import QRCode from "qrcode"
import { useRouter } from "next/navigation"
import { useSyncExternalStore } from "react"
import { useEarlyChoice } from "./client"
import { Qr } from "./qr"
import { PrintButton } from "./print-button"
import { Button, ButtonLink, Field, Select } from "./ui"

export type PosterItem = { id: string; name: string; path: string; heading: string; steps: string[] }
const never = () => () => {}
export function Poster({ organization, items, current, back }: { organization: string; items: PosterItem[]; current: PosterItem; back: string }) {
  const router = useRouter(), host = useSyncExternalStore(never, () => location.host, () => "")
  const show = (id: string) => router.replace(`?for=${id}`), field = useEarlyChoice<HTMLSelectElement>(current.id, show)
  async function download() {
    const a = document.createElement("a")
    a.href = await QRCode.toDataURL(location.origin + current.path, { width: 1200, margin: 2, errorCorrectionLevel: "M", color: { dark: "#0e1b33" } })
    a.download = `queueai-${current.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "code"}.png`
    a.click()
  }
  return <>
    <div className="no-print border-b border-line bg-surface"><div className="mx-auto flex max-w-4xl flex-wrap items-end gap-3 px-4 py-4">
      <Field label="Code for"><Select ref={field} value={current.id} onChange={(e) => show(e.target.value)}>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
      <PrintButton /><Button variant="secondary" onClick={download}>Download QR code</Button><ButtonLink variant="quiet" href={back}>Back</ButtonLink></div></div>
    <main className="mx-auto flex max-w-3xl flex-col items-center px-6 py-10 text-center">
      <p className="text-3xl font-bold">{organization}</p><h1 className="mt-2 text-5xl leading-tight text-balance">{current.heading}</h1>
      <Qr key={current.path} path={current.path} label={`QR code for ${current.name}`} className="my-8 size-80 max-w-full rounded-panel" />
      <ol className="w-full max-w-md list-decimal space-y-2 pl-6 text-left text-2xl">{current.steps.map((s) => <li key={s}>{s}</li>)}</ol>
      <p className="mt-8 text-xl">No smartphone? Ask our staff for a ticket.</p><p className="mt-2 break-all text-lg text-soft">{host + current.path}</p>
    </main></>
}
