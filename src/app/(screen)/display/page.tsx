import type { Metadata } from "next"
import { Brand } from "@/components/brand"
import { ButtonLink } from "@/components/ui"
export const metadata: Metadata = { title: "Display" }
export default function DisplayStart() {
  return <main className="mx-auto max-w-xl px-4 py-12"><Brand /><h1 className="mt-8 text-3xl">Open the display for a branch</h1><p className="mb-6 mt-3 text-lg text-soft">Each branch has its own display address. Owners, admins and branch managers find it in their workspace, under QR codes and screens.</p><ButtonLink href="/start">Go to my workspace</ButtonLink></main>
}
