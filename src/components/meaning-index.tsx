"use client"
import { useEffect, useState } from "react"
import { indexNext } from "@/app/actions/knowledge"
/** Works through new documents a few parts at a time while this page is open, and carries on at the next visit. */
export function MeaningIndex({ org, left: start }: { org: string; left: number }) {
  const [left, setLeft] = useState(start), [stopped, setStopped] = useState(false)
  useEffect(() => {
    let on = true
    void (async () => {
      for (let n = start; on && n > 0;) {
        const next = await indexNext(org).catch(() => null)
        if (!on) return
        if (next === null || next >= n) return setStopped(true)
        n = next; setLeft(n)
      }
    })()
    return () => { on = false }
  }, [org, start])
  if (!start) return null
  return <p role="status" className="mb-4 text-soft">{left === 0 ? "Search by meaning is ready." : stopped ? "Search by meaning is not available right now, so the assistant matches words only." : `Preparing search by meaning. ${left} ${left === 1 ? "part" : "parts"} left. You can keep working.`}</p>
}
