import type { CSSProperties } from "react"
/** Little pieces of torn ticket. */
export const Confetti = () => <div aria-hidden className="confetti">{Array.from({ length: 26 }, (_, i) => { const a = (i / 26) * Math.PI * 2 + (i % 3) * 0.2, far = 90 + ((i * 47) % 130)
  return <i key={i} style={{ "--x": `${Math.round(Math.cos(a) * far * 1.3)}px`, "--y": `${Math.round(Math.sin(a) * far - 60)}px`, "--r": `${(i * 97) % 540}deg`, "--d": `${(i % 5) * 18}ms`, background: ["var(--color-brand)", "var(--color-signal)", "#9cd3ff", "#54d6a8", "var(--color-duckling)"][i % 5] } as CSSProperties} /> })}</div>
