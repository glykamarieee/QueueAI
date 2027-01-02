import { Notice } from "./ui"

/** Terms and Privacy share one layout: an index that stays in view, and short sections. */
export function Legal({ title, sections }: { title: string; sections: readonly (readonly [string, string, readonly string[]])[] }) {
  return <div className="mx-auto max-w-6xl px-5 pb-24 pt-32 sm:px-6 sm:pt-40"><h1 className="text-[clamp(2.5rem,6vw,4rem)] font-bold tracking-[-0.045em]">{title}</h1>
    <div className="mt-10 grid gap-10 md:grid-cols-[14rem_1fr] md:gap-16">
      <nav aria-label="On this page" className="md:sticky md:top-28 md:self-start"><p className="text-sm text-soft">On this page</p><ul className="mt-1">{sections.map(([id, name]) => <li key={id}><a href={`#${id}`} className="flex min-h-11 items-center font-semibold text-brand-ink hover:underline md:min-h-9">{name}</a></li>)}</ul></nav>
      <div className="max-w-[42rem]"><Notice tone="signal">Draft, January 2, 2027. This describes how Ducq works today. The owner has not approved the final text yet.</Notice>
        {sections.map(([id, name, lines]) => <section key={id} id={id} className="scroll-mt-28 pt-9"><h2 className="text-2xl">{name}</h2>{lines.map((l) => <p key={l} className="mt-3 text-lg text-soft">{l}</p>)}</section>)}</div></div></div>
}
