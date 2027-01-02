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
    a.href = await QRCode.toDataURL(location.origin + current.path, { width: 1200, margin: 2, errorCorrectionLevel: "M", color: { dark: "#062b3a" } })
    a.download = `ducq-${current.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "code"}.png`
    a.click()
  }
  return <>
    <div className="no-print border-b border-line bg-surface"><div className="mx-auto flex max-w-4xl flex-wrap items-end gap-3 px-4 py-4">
      <Field label="Code for"><Select ref={field} value={current.id} onChange={(e) => show(e.target.value)}>{items.map((i) => <option key={i.id} value={i.id}>{i.name}</option>)}</Select></Field>
      <PrintButton /><Button variant="secondary" onClick={download}>Download QR code</Button><ButtonLink variant="quiet" href={back}>Back</ButtonLink></div></div>
    <main className="poster mx-auto my-8 flex w-full max-w-[52rem] flex-col overflow-hidden bg-white text-[#062b3a] print:my-0 print:max-w-none">
      <div className="bg-[#0a70d2] px-[7%] pb-[7%] pt-[6%] text-white [print-color-adjust:exact]"><p className="text-2xl font-bold sm:text-3xl">{organization}</p>
        <p className="mt-[7%] text-[clamp(2.75rem,10vw,6rem)] font-bold leading-[0.98] tracking-[-0.05em]"><span className="block">Skip the line.</span><span className="block">Keep your place.</span></p>
        <div className="mt-[7%] flex flex-wrap items-end gap-8 sm:flex-nowrap"><Qr key={current.path} path={current.path} label={`QR code for ${current.name}`} className="size-80 max-w-full shrink-0 rounded-[32px] p-4" />
          <div><h1 className="text-4xl leading-tight tracking-tight text-balance">{current.heading}</h1><p className="mt-3 text-2xl">Free. No app and no account needed.</p></div></div></div>
      <ol className="grid gap-6 px-[7%] py-[6%] sm:grid-cols-3">{current.steps.map((s, i) => <li key={s} className="text-xl font-bold leading-snug"><span aria-hidden className="block text-5xl text-[#0a70d2]">{i + 1}</span>{s}</li>)}</ol>
      <div className="mt-auto flex flex-wrap items-end justify-between gap-4 px-[7%] pb-[6%] text-lg"><p className="break-all">{host + current.path}</p><p>No smartphone? Ask our staff for a ticket.</p></div>
    </main></>
}
