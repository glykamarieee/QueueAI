import { createServerClient } from "@supabase/ssr"
import { NextResponse, type NextRequest } from "next/server"

const PRIVATE = /^\/(customer|account|alerts|onboarding|platform|start|proof|o|staff|admin|analytics|book|poster|welcome)(\/|$)/

/** Keeps the session fresh and sends signed-out visitors to sign in. Roles are checked again on each page and in the database. */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request })
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(list) {
        list.forEach(({ name, value }) => request.cookies.set(name, value))
        response = NextResponse.next({ request })
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options))
      },
    },
  })
  const { data } = await supabase.auth.getClaims()
  if (!data && PRIVATE.test(request.nextUrl.pathname)) {
    const url = new URL("/login", request.url)
    // A leftover sign-in cookie means the session ended, so say why they are here.
    if (request.cookies.getAll().some((c) => /^sb-.*-auth-token/.test(c.name))) url.searchParams.set("problem", "expired")
    url.searchParams.set("next", request.nextUrl.pathname + request.nextUrl.search)
    return NextResponse.redirect(url)
  }
  return response
}

export const config = { matcher: ["/((?!_next/|.well-known/|favicon.ico|icon|manifest.webmanifest|sw.js|Ducq.apk|QueueAI.apk|ducks/|offline.html|t/|display|kiosk).*)"] }
