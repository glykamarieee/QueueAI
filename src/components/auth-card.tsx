import type { ReactNode } from "react"
import { cn } from "./ui"
/** Sign-in and registration pages share the product's paper ticket: a header, a tear line, then the form. */
export const AuthCard = ({ title, intro, over, wide, children }: { title: string; intro?: ReactNode; over?: string; wide?: boolean; children: ReactNode }) => (
  <div className={cn("mx-auto w-full animate-enter drop-shadow-[0_14px_22px_rgb(32_38_45/0.12)]", wide ? "max-w-2xl" : "max-w-lg")}>
    <header className="ticket-top rounded-t-panel bg-navy px-6 pb-7 pt-6 text-white sm:px-8">{over && <p className="mb-1 font-semibold text-white/85">{over}</p>}<h1 className="text-3xl">{title}</h1>{intro && <p className="mt-2 text-white/90">{intro}</p>}</header>
    <div className="ticket-bottom relative rounded-b-panel bg-surface px-6 pb-7 pt-8 before:absolute before:inset-x-4 before:top-0 before:border-t-2 before:border-dashed before:border-line sm:px-8">{children}</div>
  </div>
)
