import type { Metadata } from "next"
import { Ask } from "@/components/ask"
import { AddDocument, Documents, type Doc } from "@/components/knowledge"
import { MeaningIndex } from "@/components/meaning-index"
import { Heading, Panel } from "@/components/ui"
import { requireSection } from "@/lib/auth"
import { must } from "@/lib/data"
import { createClient } from "@/lib/supabase/server"

export const metadata: Metadata = { title: "Assistant" }
export default async function Knowledge({ params }: PageProps<"/o/[slug]/knowledge">) {
  const m = await requireSection((await params).slug, "knowledge"), org = m.organization.id
  const db = await createClient(), left = process.env.EMBED_KEY ? await db.rpc("parts_left", { p_org: org }) : null
  const rows = must<Doc[]>(await db.from("knowledge_documents").select("id, title, source, is_public, characters, indexed_at").eq("organization_id", org).order("title"))
  return <><Heading title="Assistant" actions={<AddDocument org={org} />}>It answers questions using only the documents you add here, and shows where each answer comes from.</Heading>
    <div className="grid items-start gap-6 lg:grid-cols-[1.6fr_1fr]">
      <section aria-labelledby="documents"><h2 id="documents" className="mb-3 text-xl">Documents</h2><MeaningIndex org={org} left={left?.data ?? 0} /><Documents org={org} rows={rows} /></section>
      <Panel><h2 className="mb-3 text-xl">Try a question</h2><Ask place={{ org }} hint="Your team's answers can include team-only documents." /></Panel>
    </div></>
}
