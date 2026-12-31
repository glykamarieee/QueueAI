/** Asks the small open model in Supabase for the meaning of up to 8 texts. Null when it is not set up or not answering, and then words alone are searched. */
export async function embed(texts: string[], wait = 6000): Promise<number[][] | null> {
  const key = process.env.EMBED_KEY, anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if (!key || !anon) return null
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/functions/v1/embed`, { method: "POST", signal: AbortSignal.timeout(wait), headers: { "content-type": "application/json", authorization: `Bearer ${anon}`, apikey: anon, "x-embed-key": key }, body: JSON.stringify({ texts: texts.map((t) => t.slice(0, 2000)) }) })
    const { vectors } = r.ok ? await r.json() : { vectors: null }
    return Array.isArray(vectors) && vectors.length === texts.length && vectors.every((v) => Array.isArray(v) && v.length === 384 && v.every(Number.isFinite)) ? vectors : null
  } catch { return null }
}
