"use client"
import { useState, useTransition } from "react"
import { ask, type Answer } from "@/app/actions/knowledge"
import { ModalButton } from "./client"
import { Button, Field, Input, Notice } from "./ui"

/** Answers from the organization's own documents and always shows where the answer comes from. */
export function Ask({ place, hint }: { place: { code: string } | { org: string }; hint: string }) {
  const [pending, start] = useTransition()
  const [result, setResult] = useState<(Answer & { question: string }) | null>(null)
  return (
    <div>
      <form className="space-y-3" onSubmit={(e) => {
        e.preventDefault()
        const question = String(new FormData(e.currentTarget).get("question"))
        start(async () => { const r = await ask(place, question).catch((): Answer => ({ ok: false, error: "No connection to the server. Try again." })); setResult({ ...r, question }) })
      }}>
        <Field label="Your question" hint={hint}><Input name="question" required minLength={2} maxLength={500} autoComplete="off" /></Field>
        <Button type="submit" variant="secondary" disabled={pending}>{pending ? "Looking…" : "Ask"}</Button>
      </form>
      <div aria-live="polite" className="mt-4">
        {result && !pending && (!result.ok ? <Notice tone="bad">{result.error}</Notice> : result.sources.length === 0
          ? <Notice tone="neutral">Nothing about this was found in the documents. Please ask a staff member.</Notice>
          : <div className="space-y-3">
            <p className="font-semibold">{result.question}</p>
            {result.answer ? <><p className="whitespace-pre-line">{result.answer}</p><p className="text-sm text-soft">Written by an AI model from the sources below. Check them before you rely on it.</p></>
              : <p className="text-sm text-soft">These parts of the documents match your question.</p>}
            <ul className="space-y-2">{result.sources.map((s, i) => <li key={i}><details open={!result.answer && i === 0} className="rounded-control border border-line px-4 py-3"><summary className="cursor-pointer font-semibold">{s.title}</summary><p className="mt-2 whitespace-pre-line break-words">{s.content}</p></details></li>)}</ul>
          </div>)}
      </div>
    </div>
  )
}

export const AskButton = ({ org }: { org: string }) => <ModalButton variant="secondary" label="Ask the assistant" title="Ask the assistant">{() => <Ask place={{ org }} hint="Answers come from your organization's documents, including team-only ones." />}</ModalButton>
