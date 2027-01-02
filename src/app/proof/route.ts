import { notFound, redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
/** Opens a private proof file through a link that works for one minute. The database checks who is asking and writes it to the activity log first, then storage checks again. */
export async function GET(request: NextRequest) {
  const db = await createClient(), path = request.nextUrl.searchParams.get("path") ?? ""
  if ((await db.rpc("open_proof", { p_path: path })).error) notFound()
  const { data } = await db.storage.from("priority-proofs").createSignedUrl(path, 60)
  redirect(data?.signedUrl ?? notFound())
}
