"use client"
/** Shown when even the page frame fails. Global styles are not loaded here, so it brings its own. */
export default function GlobalError() {
  return <html lang="en"><head><title>QueueAI could not load</title><meta name="viewport" content="width=device-width, initial-scale=1" /></head>
    <body style={{ colorScheme: "light dark", margin: 0, fontFamily: "system-ui, sans-serif", lineHeight: 1.5 }}><main style={{ maxWidth: "32rem", margin: "0 auto", padding: "5rem 1rem" }}>
      <h1>QueueAI could not load</h1><p>The connection may have dropped or the service may be busy. Your tickets are safe.</p>
      <button onClick={() => location.reload()} style={{ minHeight: 44, padding: "0 1.25rem", font: "inherit", fontWeight: 600 }}>Try again</button></main></body></html>
}
