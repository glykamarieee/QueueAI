import clsx from "clsx"
import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { twMerge } from "tailwind-merge"

export const cn = (...v: Parameters<typeof clsx>) => twMerge(clsx(v))

type Look = { variant?: "primary" | "secondary" | "quiet" | "danger" | "signal"; size?: "md" | "lg" | "sm" }
export const buttonClass = ({ variant = "primary", size = "md" }: Look = {}) => cn(
  "inline-flex items-center justify-center gap-2 rounded-control font-semibold text-center transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] disabled:opacity-55 disabled:active:scale-100",
  size === "sm" ? "min-h-9 px-3 text-sm" : size === "lg" ? "min-h-14 px-6 text-lg" : "min-h-11 px-4",
  variant === "primary" && "bg-navy text-white hover:bg-navy-deep",
  variant === "secondary" && "border border-edge bg-surface text-ink hover:border-ink hover:bg-paper",
  variant === "quiet" && "text-navy hover:bg-navy-tint",
  variant === "danger" && "border border-bad bg-surface text-bad hover:bg-bad-tint",
  variant === "signal" && "bg-signal text-ink hover:brightness-95",
)
export const Button = ({ variant, size, className, type = "button", ...p }: ComponentProps<"button"> & Look) =>
  <button type={type} className={cn(buttonClass({ variant, size }), className)} {...p} />
export const ButtonLink = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) =>
  <Link className={cn(buttonClass({ variant, size }), className)} {...p} />

const control = "w-full rounded-control border border-edge bg-surface px-3 text-base text-ink placeholder:text-soft/80 transition-colors hover:border-ink aria-invalid:border-bad"
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(control, "min-h-11", className)} {...p} />
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(control, "min-h-11", className)} {...p} />
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={cn(control, "py-2.5", className)} {...p} />

/** Wraps one control in its label. The hint is read together with the label. */
export const Field = ({ label, hint, children, className }: { label: string; hint?: ReactNode; children: ReactNode; className?: string }) => (
  <label className={cn("block", className)}>
    <span className="mb-1.5 block font-semibold">{label}</span>
    {children}
    {hint && <span className="mt-1.5 block text-sm text-soft">{hint}</span>}
  </label>
)
export const Check = ({ label, hint, ...p }: ComponentProps<"input"> & { label: string; hint?: string }) => (
  <label className="flex min-h-11 items-start gap-3 py-2">
    <input type="checkbox" className="mt-0.5 size-5 shrink-0 accent-navy" {...p} />
    <span><span className="font-semibold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
  </label>
)

export const Panel = ({ className, ...p }: ComponentProps<"section">) => <section className={cn("rounded-panel border border-line bg-surface p-5 sm:p-6", className)} {...p} />

export const Heading = ({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
    <div className="max-w-2xl"><h1 className="text-3xl">{title}</h1>{children && <p className="mt-2 text-soft">{children}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
)

const TONES = { neutral: "bg-sunken text-ink", info: "bg-navy-tint text-navy", signal: "bg-signal-tint text-signal-ink", good: "bg-good-tint text-good", bad: "bg-bad-tint text-bad" }
export type Tone = keyof typeof TONES
export const Badge = ({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) =>
  <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold", TONES[tone], className)} {...p} />
export const Notice = ({ tone = "info", className, ...p }: ComponentProps<"div"> & { tone?: Tone }) =>
  <div className={cn("rounded-control px-4 py-3", TONES[tone], className)} {...p} />

export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="rounded-panel border border-dashed border-edge px-6 py-10 text-center">
    <p className="text-lg font-bold">{title}</p>
    {children && <p className="mx-auto mt-1 max-w-md text-soft">{children}</p>}
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
)
export const Skeleton = ({ className }: { className?: string }) => <div className={cn("animate-pulse-soft rounded-panel bg-sunken", className)} />
export const PageSkeleton = () => (
  <div role="status" className="space-y-5"><span className="sr-only">Loading</span><Skeleton className="h-9 w-56" /><Skeleton className="h-28" /><Skeleton className="h-56" /></div>
)
/** Wide tables scroll inside their own frame, never the page. */
export const Table = ({ label, head, narrow, children }: { label: string; head: ReactNode[]; narrow?: boolean; children: ReactNode }) => (
  <div className="relative overflow-x-auto" tabIndex={0} role="region" aria-label={label}>
    <table className={`w-full text-left tabular-nums ${narrow ? "" : "min-w-130"}`}>
      <thead><tr className="border-b border-line text-sm text-soft">{head.map((h, i) => <th key={i} scope="col" className="py-2 pr-4 font-semibold">{h}</th>)}</tr></thead>
      <tbody className="[&_td]:py-2.5 [&_td]:pr-4 [&_tr+tr]:border-t [&_tr+tr]:border-line">{children}</tbody>
    </table>
  </div>
)
