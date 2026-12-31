"use server"
import { refresh } from "next/cache"
import { headers } from "next/headers"
import { z } from "zod"
import { explain } from "@/lib/errors"
import { extract } from "@/lib/extract"
import { chunk, MAX_FILE, relevant, type Source } from "@/lib/knowledge"
import { planByRules, runTool, type Facts } from "@/lib/agent"
import { embed } from "@/lib/embed"
import { dayIn } from "@/lib/format"
import { askModel, pickTool } from "@/lib/model"
import { createClient } from "@/lib/supabase/server"
import type { Result } from "@/lib/types"

/** Adds a document, or replaces the text of an existing one. The database checks the role. */
export async function saveDocument(org: string, id: string | null, form: FormData): Promise<Result> {
  if (!z.uuid().safeParse(org).success || (id && !z.uuid().safeParse(id).success)) return { ok: false, error: explain({ message: "NOT_FOUND" }) }
  const file = form.get("file"), pasted = String(form.get("text") ?? "").trim(), hasFile = file instanceof File && file.size > 0
  const title = String(form.get("title") ?? "").trim() || (hasFile ? file.name.replace(/\.[^.]+$/, "") : "")
  if (!title) return { ok: false, error: "Add a title.", field: "title" }
  if (!hasFile && !pasted) return { ok: false, error: "Choose a file or paste some text.", field: "text" }
  if (hasFile && pasted) return { ok: false, error: "Use a file or pasted text, not both.", field: "text" }
  if (hasFile && file.size > MAX_FILE) return { ok: false, error: "The file is too large. The limit is 4 MB.", field: "file" }
  const read = hasFile ? await extract(file.name, new Uint8Array(await file.arrayBuffer())) : { type: "text" as const, text: pasted }
  if (typeof read === "string") return { ok: false, error: read, field: "file" }
  const { error } = await (await createClient()).rpc("save_document", { p_org: org, p_id: id, p_title: title, p_source: read.type, p_public: form.has("public"), p_chunks: chunk(read.text) })
  if (error) return { ok: false, error: explain(error) }
  refresh()
  return { ok: true, message: id ? "Document replaced" : "Document added" }
}

/** Gives the next few parts their meaning. Returns how many are left, or null when the model is not available. */
export async function indexNext(org: string): Promise<number | null> {
  if (!z.uuid().safeParse(org).success) return null
  const db = await createClient(), { data, error } = await db.rpc("parts_to_index", { p_org: org })
  if (error) return null
  const parts = data as { id: string; content: string }[]
  if (parts.length) {
    const vectors = await embed(parts.map((p) => p.content), 20_000)
    if (!vectors) return null
    const saved = await Promise.all(parts.map((p, i) => db.rpc("save_embedding", { p_org: org, p_id: p.id, p_vector: vectors[i] })))
    if (saved.some((r) => r.error)) return null
  }
  const left = await db.rpc("parts_left", { p_org: org })
  return left.error ? null : (left.data as number)
}

export type Answer = { ok: true; answer: string | null; sources: Source[]; facts?: Facts } | { ok: false; error: string }
/** Questions about the queues themselves. Fixed patterns come first, then a model when one is set up. Null means: search the documents. */
async function lookUp(org: string, question: string): Promise<Answer | null> {
  const rules = planByRules(question), plan = rules ?? (await pickTool(question))
  if (!plan) return null
  const db = await createClient()
  const { error } = await db.rpc("log_tool", { p_org: org, p_tool: plan.tool, p_model: rules ? null : (plan as { model?: string }).model ?? null })
  if (error) return { ok: false, error: explain(error) }
  const { data: o } = await db.from("organizations").select("timezone").eq("id", org).single()
  try {
    const facts = await runTool(plan, org, dayIn(o?.timezone ?? "UTC"), async (name, args) => { const r = await db.rpc(name, args); if (r.error) throw r.error; return r.data })
    return { ok: true, answer: null, sources: [], facts }
  } catch (e) {
    const err = e as { message: string }
    return { ok: false, error: err.message === "NOT_ALLOWED" ? "Your role does not include reports. Ask a manager." : explain(err) }
  }
}
/** Customers ask with a branch code and see public documents only. The team asks with the organization. */
export async function ask(place: { code: string } | { org: string }, question: string): Promise<Answer> {
  const q = z.string().trim().min(2).max(500).safeParse(question)
  if (!q.success) return { ok: false, error: "Type a question of up to 500 characters." }
  const where = "org" in place ? { p_org: String(place.org) } : { p_code: String(place.code) }
  if ("org" in place) { const live = await lookUp(String(place.org), q.data); if (live) return live }
  const db = await createClient()
  const [meaning] = (await embed([q.data], 2500)) ?? []
  const { data, error } = await db.rpc("search_knowledge", { ...where, p_query: q.data, p_vector: meaning ?? null, p_client: (await headers()).get("x-forwarded-for")?.split(",")[0].trim() ?? null })
  if (error) return { ok: false, error: explain(error) }
  const found = relevant(data as (Source & { score: number })[]).map(({ title, content }) => ({ title, content }))
  const reply = found.length ? await askModel(q.data, found) : null
  const sources = reply ? reply.sources.map((n) => found[n - 1]) : found
  await db.rpc("log_assistant", { ...where, p_method: reply ? "model" : found.length ? "search" : "none", p_model: reply?.model ?? null, p_sources: sources.length })
  return { ok: true, answer: reply?.answer ?? null, sources }
}
