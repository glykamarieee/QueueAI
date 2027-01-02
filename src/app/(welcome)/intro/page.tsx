import type { Metadata } from "next"
import { Welcome } from "@/components/welcome/welcome"
export const metadata: Metadata = { title: "Welcome", robots: { index: false } }
/** The first thing the installed app shows. No account is needed. */
export default function Intro() {
  return <main id="main" className="relative isolate h-dvh min-h-[34rem] overflow-hidden"><div aria-hidden className="sky absolute inset-0 -z-10" /><Welcome userId={null} name={null} kind="customer" home="/hello" tour="/hello?guide=1" /></main>
}
