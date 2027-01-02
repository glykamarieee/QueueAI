import type { Metadata } from "next"
import { Duck } from "@/components/brand"
import { MessageForm } from "@/components/message-form"
export const metadata: Metadata = { title: "Report a problem", description: "Tell us when something on Ducq does not work." }
export default function Page() {
  return <div className="mx-auto grid max-w-6xl gap-10 px-5 pb-24 pt-32 sm:px-6 sm:pt-40 lg:grid-cols-2 lg:gap-16"><div><h1 className="text-[clamp(2.5rem,6vw,4rem)] font-bold tracking-[-0.045em]">Report a problem</h1><p className="mt-4 max-w-md text-xl text-soft">Tell us what went wrong. Small things count too.</p><Duck pose="waiting" className="mt-8 w-72 max-lg:hidden" /></div><MessageForm kind="report" /></div>
}
