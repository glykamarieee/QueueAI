"use client"
import { X } from "lucide-react"
import { createContext, startTransition, use, useActionState, useCallback, useEffect, useRef, useState, useTransition, type ComponentProps, type ReactNode } from "react"
import type { Result } from "@/lib/types"
import { useRouter } from "next/navigation"
import { Button, Notice, cn } from "./ui"

type Toast = { id: number; text: string; bad: boolean }
const ToastContext = createContext<(text: string, bad?: boolean) => void>(() => {})
export const useToast = () => use(ToastContext)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [list, setList] = useState<Toast[]>([])
  const next = useRef(0)
  const show = useCallback((text: string, bad = false) => {
    const id = ++next.current
    setList((l) => [...l.slice(-2), { id, text, bad }])
    setTimeout(() => setList((l) => l.filter((t) => t.id !== id)), bad ? 9000 : 5000)
  }, [])
  return (
    <ToastContext value={show}>
      {children}
      <div aria-live="polite" className="no-print pointer-events-none fixed inset-x-4 bottom-44 z-50 md:bottom-28 flex flex-col items-center gap-2 sm:left-auto sm:items-end">
        {list.map((t) => (
          <div key={t.id} className={cn("on-dark pointer-events-auto flex max-w-md animate-enter items-start gap-3 rounded-[18px] py-3 pl-5 pr-2 text-white shadow-float", t.bad ? "bg-bad-fill" : "bg-pop")}>
            <span>{t.text}</span>
            <button aria-label="Dismiss" onClick={() => setList((l) => l.filter((x) => x.id !== t.id))} className="grid size-7 shrink-0 place-items-center rounded hover:bg-white/15"><X className="size-4" /></button>
          </div>
        ))}
      </div>
    </ToastContext>
  )
}

const Spinner = () => <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-r-transparent" />

/** A form for a server action. Shows errors in place and confirms only after the server replies. */
export function ActionForm({ action, submit, children, onDone, reset, className, variant, wide }: {
  action: (form: FormData) => Promise<Result>; submit: string; children?: ReactNode; onDone?: (r: Result & { ok: true }) => void; reset?: boolean; className?: string
  variant?: ComponentProps<typeof Button>["variant"]; wide?: boolean
}) {
  const toast = useToast()
  const form = useRef<HTMLFormElement>(null)
  const [state, run, pending] = useActionState(async (_: Result | null, data: FormData): Promise<Result> => {
    const r = await action(data).catch((): Result => ({ ok: false, error: "No connection to the server. Nothing was saved. Try again." }))
    if (r.ok) {
      if (r.message) toast(r.message)
      if (reset) form.current?.reset()
      onDone?.(r)
    } else if (r.field) {
      const el = form.current?.elements.namedItem(r.field)
      if (el instanceof HTMLElement) { el.setAttribute("aria-invalid", "true"); el.focus() }
    }
    return r
  }, null)
  return (
    // onSubmit instead of action keeps what was typed when the server rejects it.
    <form ref={form} onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => run(data)) }} 
      onInput={(e) => (e.target as HTMLElement).removeAttribute("aria-invalid")} aria-busy={pending} className={cn("space-y-4", className)}>
      {children}
      {state && !state.ok && <Notice tone="bad" role="alert" className="animate-enter">{state.error}</Notice>}
      <Button type="submit" variant={variant} disabled={pending} className={wide ? "w-full" : ""}>{pending && <Spinner />}{pending ? "Working…" : submit}</Button>
    </form>
  )
}

export function Modal({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (open && !d?.open) d?.showModal()
    if (!open && d?.open) d.close()
    return () => d?.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} aria-label={title} onClick={(e) => { if (e.target === e.currentTarget) onClose() }}
      className="sheet max-h-[calc(100dvh-2rem)] w-[min(34rem,calc(100vw-2rem))] overflow-y-auto rounded-panel bg-surface text-ink shadow-float">
      {open && <div className="p-5 sm:p-6">
        <div className="mb-4 flex items-start justify-between gap-4"><h2 className="text-2xl">{title}</h2>
          <button aria-label="Close" onClick={onClose} className="-mr-2 -mt-2 grid size-11 shrink-0 place-items-center rounded-full bg-sunken hover:bg-line"><X className="size-5" /></button></div>
        {children}
      </div>}
    </dialog>
  )
}

/** A button that opens a dialog. Children receive a function that closes it. */
export function ModalButton({ label, title, children, ...p }: Omit<ComponentProps<typeof Button>, "children" | "title"> & { label: ReactNode; title: string; children: (close: () => void) => ReactNode }) {
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])
  return <><Button {...p} onClick={() => setOpen(true)}>{label}</Button><Modal open={open} onClose={close} title={title}>{children(close)}</Modal></>
}

/** Runs one action. With `confirm`, asks first. */
export function ActionButton({ action, confirm, children, onDone, ...p }: Omit<ComponentProps<typeof Button>, "onClick"> & {
  action: () => Promise<Result>; confirm?: { title: string; body: string; yes: string }; onDone?: () => void
}) {
  const [pending, start] = useTransition()
  const [asking, setAsking] = useState(false)
  const toast = useToast()
  const run = () => start(async () => {
    const r = await action().catch((): Result => ({ ok: false, error: "No connection to the server. Try again." }))
    setAsking(false)
    if (r.ok) { if (r.message) toast(r.message); onDone?.() } else toast(r.error, true)
  })
  return (
    <>
      <Button {...p} disabled={pending || p.disabled} aria-busy={pending} onClick={() => (confirm ? setAsking(true) : run())}>{children}</Button>
      {confirm && <Modal open={asking} onClose={() => setAsking(false)} title={confirm.title}>
        <p className="text-soft">{confirm.body}</p>
        <div className="mt-6 flex flex-wrap justify-end gap-2">
          <Button variant="secondary" onClick={() => setAsking(false)}>Go back</Button>
          <Button variant={p.variant === "danger" ? "danger" : "primary"} disabled={pending} onClick={run}>{pending ? "Working…" : confirm.yes}</Button>
        </div>
      </Modal>}
    </>
  )
}

export function CopyButton({ text, label = "Copy link", ...p }: ComponentProps<typeof Button> & { text: string; label?: string }) {
  const toast = useToast()
  return <Button variant="secondary" {...p} onClick={async () => {
    try { await navigator.clipboard.writeText(text); toast("Copied") } catch { toast("Copying is blocked by the browser. Select the text and copy it.", true) }
  }}>{label}</Button>
}

/** Loads now and then repeatedly. Stops while the tab is hidden and slows down after errors. */
export function useLive<T>(load: () => Promise<T>, seconds: number, initial: T | null = null) {
  const [data, setData] = useState<T | null>(initial)
  const [failed, setFailed] = useState(false)
  const loader = useRef(load)
  const kick = useRef<() => void>(() => {})
  useEffect(() => { loader.current = load })
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false, errors = 0, turn = 0
    const tick = async () => {
      clearTimeout(timer)
      const mine = ++turn
      try {
        const value = await loader.current()
        if (stopped || mine !== turn) return
        errors = 0; setData(value); setFailed(false)
      } catch {
        if (stopped || mine !== turn) return
        errors++; setFailed(true)
      }
      if (!document.hidden) timer = setTimeout(tick, seconds * 1000 * Math.min(6, 1 + errors))
    }
    kick.current = tick
    const wake = () => { if (!document.hidden) void tick() }
    document.addEventListener("visibilitychange", wake)
    window.addEventListener("online", wake)
    void tick()
    return () => { stopped = true; clearTimeout(timer); document.removeEventListener("visibilitychange", wake); window.removeEventListener("online", wake) }
  }, [seconds])
  return { data, failed, refresh: useCallback(() => kick.current(), []) }
}

/** On a slow connection people can change a field before the page has finished loading. The browser keeps
 *  their choice but the app never hears about it, so this passes it on once the page is ready. */
export function useEarlyChoice<T extends HTMLInputElement | HTMLSelectElement>(current: string, apply: (value: string) => void) {
  const field = useRef<T>(null), start = useRef({ current, apply })
  useEffect(() => { const v = field.current?.value; if (v && v !== start.current.current) start.current.apply(v) }, [])
  return field
}

/** Reloads the server data of the current page after a change. */
export function useSaved() {
  const router = useRouter()
  return useCallback(() => router.refresh(), [router])
}
