import { notFound, redirect } from "next/navigation"
import type { NextRequest } from "next/server"
import { createClient } from "@/lib/supabase/server"
/** Opens a private proof file through a link that works for one minute. Storage checks who is asking. */
export async function GET(request: NextRequest) {
  const { data } = await (await createClient()).storage.from("priority-proofs").createSignedUrl(request.nextUrl.searchParams.get("path") ?? "", 60)
  redirect(data?.signedUrl ?? notFound())
}
