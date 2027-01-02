import type { ReactNode } from "react"
import { cn } from "./ui"
/** Sign-in and registration pages share the product's paper ticket: a heading, a tear line, then the form. */
export const AuthCard = ({ title, intro, over, wide, children }: { title: string; intro?: ReactNode; over?: string; wide?: boolean; children: ReactNode }) => (
  <div className={cn("mx-auto w-full animate-print drop-shadow-[0_24px_30px_rgb(18_42_92/0.2)]", wide ? "max-w-2xl" : "max-w-lg")}>
    <header className="ticket-top rounded-t-[28px] bg-surface px-6 pb-7 pt-8 text-center sm:px-10">{over && <p className="mb-1 font-semibold text-brand-ink">{over}</p>}<h1 className="title">{title}</h1>{intro && <p className="mx-auto mt-2 max-w-[44ch] text-soft">{intro}</p>}</header>
    <div className="ticket-bottom tear relative bg-surface px-6 pb-11 pt-8 sm:px-10">{children}</div>
  </div>
)
