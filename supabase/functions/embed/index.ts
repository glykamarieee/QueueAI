// Turns short texts into lists of numbers that stand for their meaning. Runs the open gte-small model inside Supabase, at no cost.
// Only the website may call it: it sends the EMBED_KEY secret. Texts are not stored or logged.
declare const Deno: { serve(h: (r: Request) => Promise<Response>): void; env: { get(k: string): string | undefined } }
declare const Supabase: { ai: { Session: new (m: string) => { run(t: string, o: object): Promise<number[]> } } }
const model = new Supabase.ai.Session("gte-small")
const digest = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))

Deno.serve(async (req) => {
  const key = Deno.env.get("EMBED_KEY"), [a, b] = await Promise.all([digest(req.headers.get("x-embed-key") ?? ""), digest(key ?? "")])
  if (!key || a.some((v, i) => v !== b[i])) return new Response("Not allowed", { status: 403 })
  const body = await req.json().catch(() => null), texts: unknown = body?.texts
  if (!Array.isArray(texts) || !texts.length || texts.length > 8 || texts.some((t) => typeof t !== "string" || t.length > 2000)) return new Response("Send 1 to 8 texts", { status: 400 })
  const vectors: number[][] = []
  for (const t of texts as string[]) vectors.push(await model.run(t, { mean_pool: true, normalize: true }))
  return Response.json({ vectors })
})
