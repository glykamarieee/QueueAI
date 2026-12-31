"use server"
import { refresh } from "next/cache"
import { z } from "zod"
import { explain } from "@/lib/errors"
import { PROOF_MAX, proofType } from "@/lib/proof"
import { createClient } from "@/lib/supabase/server"
import type { Result } from "@/lib/types"

const BUCKET = "priority-proofs", EXT = { "image/jpeg": "jpg", "image/png": "png", "application/pdf": "pdf" }
type Checked = { bytes: Uint8Array; type: keyof typeof EXT }
async function check(file: FormDataEntryValue | null): Promise<Checked | string | null> {
  if (!(file instanceof File) || file.size === 0) return null
  if (file.size > PROOF_MAX) return "The file is too large. The limit is 4 MB."
  const bytes = new Uint8Array(await file.arrayBuffer()), type = proofType(bytes)
  return type ? { bytes, type } : "Use a JPG, PNG or PDF file."
}
async function store(request: string, { bytes, type }: Checked): Promise<string | null> {
  const db = await createClient(), path = `${request}/${crypto.randomUUID()}.${EXT[type]}`
  const up = await db.storage.from(BUCKET).upload(path, bytes, { contentType: type })
  if (up.error) return "The file could not be uploaded. Try again."
  const { error } = await db.rpc("attach_document", { p_request: request, p_path: path, p_type: type, p_bytes: bytes.length })
  if (!error) return null
  await db.storage.from(BUCKET).remove([path])
  return explain(error)
}

export async function requestPriority(needsProof: string[], form: FormData): Promise<Result> {
  const category = z.uuid().safeParse(form.get("category"))
  if (!category.success) return { ok: false, error: "Choose a priority group.", field: "category" }
  const file = await check(form.get("proof"))
  if (typeof file === "string") return { ok: false, error: file, field: "proof" }
  if (!file && needsProof.includes(category.data)) return { ok: false, error: "This group needs a proof document. Add a JPG, PNG or PDF.", field: "proof" }
  const { data, error } = await (await createClient()).rpc("request_priority", { p_category: category.data, p_message: form.get("message") })
  if (error) return { ok: false, error: explain(error) }
  const problem = file && await store(data, file)
  refresh()
  return problem ? { ok: false, error: `Your request is saved, but the document is missing. ${problem} You can add it to the request below.` } : { ok: true, message: "Request sent. It is now pending verification" }
}
export async function addProof(request: string, form: FormData): Promise<Result> {
  const file = await check(form.get("proof"))
  if (!file || typeof file === "string") return { ok: false, error: file ?? "Choose a file.", field: "proof" }
  if (!z.uuid().safeParse(request).success) return { ok: false, error: explain({ message: "NOT_FOUND" }) }
  const problem = await store(request, file)
  refresh()
  return problem ? { ok: false, error: problem, field: "proof" } : { ok: true, message: "Document added" }
}
/** Removes the request and its documents. */
export async function withdrawPriority(request: string): Promise<Result> {
  const db = await createClient()
  const { data: { user } } = await db.auth.getUser()
  const { data: files } = await db.from("customer_documents").select("path").eq("request_id", request).eq("customer_id", user?.id ?? "")
  if (files?.length && (await db.storage.from(BUCKET).remove(files.map((f) => f.path))).error) return { ok: false, error: "The documents could not be removed. Try again." }
  const { error } = await db.rpc("withdraw_priority", { p_request: request })
  if (error) return { ok: false, error: explain(error) }
  refresh()
  return { ok: true, message: "Request and documents deleted" }
}
