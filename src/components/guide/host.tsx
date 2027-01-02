"use client"
import dynamic from "next/dynamic"
import { usePathname, useRouter, useSearchParams } from "next/navigation"
import { useEffect, useState } from "react"
import type { GuideKind } from "@/lib/roles"

const Tour = dynamic(() => import("./tour"), { ssr: false })
/** Starts the guide when the address says ?guide. Nothing of the guide loads before that.
 *  It sits in a layout, so the guide stays open while the person moves between pages. */
export function GuideHost({ kind, base = "", pages = [], platform, userId }: { pages?: string[]; platform?: boolean; kind: GuideKind | "guest"; base?: string; userId: string | null }) {
  const wanted = useSearchParams().has("guide"), path = usePathname(), router = useRouter(), [on, setOn] = useState<GuideKind | "guest" | null>(null)
  const mine = base ? true : !path.startsWith("/o/")
  useEffect(() => { if (wanted && mine) { setOn(platform && path === "/platform" ? "platform" : kind); router.replace(path, { scroll: false }) } }, [wanted, mine, kind, platform, path, router]) // eslint-disable-line react-hooks/set-state-in-effect -- the address is the outside event
  return on ? <Tour kind={on} base={base} pages={pages} userId={userId} close={() => setOn(null)} /> : null
}
