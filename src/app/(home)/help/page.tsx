import type { Metadata } from "next"
import { HelpCenter } from "@/components/help-center"
import { ButtonLink } from "@/components/ui"
export const metadata: Metadata = { title: "Help Center", description: "Answers about tickets, waiting times, alerts, appointments and accounts on Ducq." }
export default function Page() { return <><HelpCenter /><div className="mx-auto flex max-w-6xl flex-wrap gap-2.5 px-5 pb-24 sm:px-6"><ButtonLink href="/contact">Contact us</ButtonLink><ButtonLink href="/report" variant="secondary">Report a problem</ButtonLink></div></> }
