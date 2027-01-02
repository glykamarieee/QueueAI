import clsx from "clsx"
import Link from "next/link"
import type { ComponentProps, ReactNode } from "react"
import { twMerge } from "tailwind-merge"

export const cn = (...v: Parameters<typeof clsx>) => twMerge(clsx(v))

type Look = { variant?: "primary" | "secondary" | "quiet" | "danger" | "signal"; size?: "md" | "lg" | "sm" }
export const buttonClass = ({ variant = "primary", size = "md" }: Look = {}) => cn(
  "inline-flex items-center justify-center gap-2 rounded-full font-semibold text-center transition-[background-color,border-color,transform,box-shadow] duration-150 active:scale-[0.97] disabled:opacity-55 disabled:active:scale-100",
  size === "sm" ? "min-h-9 px-4 text-sm" : size === "lg" ? "min-h-14 px-7 text-lg" : "min-h-11 px-5",
  variant === "primary" && "bg-brand text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.28),0_10px_22px_-12px_var(--color-brand)] hover:bg-brand-deep",
  variant === "secondary" && "border border-line bg-surface text-ink hover:border-edge hover:bg-sunken",
  variant === "quiet" && "text-brand-ink hover:bg-brand-tint",
  variant === "danger" && "border border-bad bg-surface text-bad hover:bg-bad-tint",
  variant === "signal" && "bg-signal text-on-signal hover:brightness-95",
)
export const Button = ({ variant, size, className, type = "button", ...p }: ComponentProps<"button"> & Look) =>
  <button type={type} className={cn(buttonClass({ variant, size }), className)} {...p} />
export const ButtonLink = ({ variant, size, className, ...p }: ComponentProps<typeof Link> & Look) =>
  <Link className={cn(buttonClass({ variant, size }), className)} {...p} />

const control = "w-full rounded-control border border-line bg-sunken px-4 text-base text-ink placeholder:text-soft transition-[background-color,border-color,box-shadow] duration-150 hover:border-edge focus-visible:border-brand-ink focus-visible:bg-surface focus-visible:outline-0 focus-visible:rounded-control focus-visible:shadow-[0_0_0_4px_color-mix(in_srgb,var(--color-brand)_35%,transparent)] aria-invalid:border-bad contrast-more:border-edge"
export const Input = ({ className, ...p }: ComponentProps<"input">) => <input className={cn(control, "min-h-12", className)} {...p} />
export const Select = ({ className, ...p }: ComponentProps<"select">) => <select className={cn(control, "chevron min-h-12 appearance-none pr-10", className)} {...p} />
export const Textarea = ({ className, ...p }: ComponentProps<"textarea">) => <textarea rows={3} className={cn(control, "py-3", className)} {...p} />

export const SkipLink = () => <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:rounded-full focus:bg-brand focus:px-5 focus:py-3 focus:font-semibold focus:text-white">Skip to content</a>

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
    <input type="checkbox" className="switch" {...p} />
    <span><span className="font-semibold">{label}</span>{hint && <span className="block text-sm text-soft">{hint}</span>}</span>
  </label>
)

export const Panel = ({ className, ...p }: ComponentProps<"section">) => <section className={cn("rounded-panel border border-line/70 bg-surface p-5 shadow-lift sm:p-6", className)} {...p} />

export const Heading = ({ title, children, actions }: { title: string; children?: ReactNode; actions?: ReactNode }) => (
  <header className="mb-6 flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
    <div className="max-w-2xl"><h1 className="title">{title}</h1>{children && <p className="mt-2 text-soft">{children}</p>}</div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>
)

const TONES = { neutral: "bg-sunken text-ink", info: "bg-brand-tint text-brand-ink", signal: "bg-signal-tint text-signal-ink", good: "bg-good-tint text-good", bad: "bg-bad-tint text-bad" }
export type Tone = keyof typeof TONES
export const Badge = ({ tone = "neutral", className, ...p }: ComponentProps<"span"> & { tone?: Tone }) =>
  <span className={cn("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-sm font-semibold ring-1 ring-current/15 ring-inset", TONES[tone], className)} {...p} />
export const Notice = ({ tone = "info", className, ...p }: ComponentProps<"div"> & { tone?: Tone }) =>
  <div className={cn("rounded-[18px] px-5 py-3.5", TONES[tone], className)} {...p} />

/** A blank ticket stands in for "nothing here yet". */
export const Empty = ({ title, children, action }: { title: string; children?: ReactNode; action?: ReactNode }) => (
  <div className="rounded-panel border border-dashed border-edge/60 px-6 py-10 text-center">
    <svg viewBox="0 0 96 64" className="mx-auto mb-4 h-14 animate-hover" aria-hidden><path d="M8 14a8 8 0 0 1 8-8h64a8 8 0 0 1 8 8v10a8 8 0 0 0 0 16v10a8 8 0 0 1-8 8H16a8 8 0 0 1-8-8V40a8 8 0 0 0 0-16z" className="fill-brand-tint" /><path d="M62 12v40" strokeDasharray="4 5" strokeWidth="2.5" strokeLinecap="round" className="stroke-brand-ink/50" /><path d="M22 27h26M22 38h16" strokeWidth="5" strokeLinecap="round" className="stroke-brand-ink/35" /></svg>
    <p className="text-lg font-bold">{title}</p>
    {children && <p className="mx-auto mt-1 max-w-md text-soft">{children}</p>}
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
)
/** The usual frame for a list of rows. */
export const LIST = "divide-y divide-line overflow-hidden rounded-panel border border-line/70 bg-surface shadow-lift"
/** Headline numbers. The first one leads, so it is filled in. */
export const Stats = ({ rows }: { rows: [string, string | number][] }) => (
  <dl data-guide="stats" className={cn("mb-8 grid grid-cols-2 gap-3", rows.length % 2 > 0 && "max-sm:[&>:first-child]:col-span-2", rows.length > 6 ? "sm:grid-cols-4 sm:[&>:first-child]:col-span-2" : "sm:grid-cols-[repeat(auto-fit,minmax(10rem,1fr))]")}>{rows.map(([k, v], i) => (
    <div key={k} className={cn("flex min-h-28 flex-col justify-between gap-3 rounded-panel p-4 sm:p-5", i ? "border border-line/70 bg-surface shadow-lift" : "bg-brand text-white print:border print:border-line print:bg-white print:text-black")}><dt className={i ? "text-soft" : ""}>{k}</dt><dd className="text-[clamp(1.35rem,2.4vw,1.8rem)] font-bold leading-tight tracking-[-0.03em] tabular-nums">{v}</dd></div>))}</dl>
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
