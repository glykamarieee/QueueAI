// Browser tests against a production build and the local stack.
//   npm run test:e2e              builds, then runs everything
//   node scripts/e2e.mjs serve    only starts the servers (used by Playwright)
import { spawn } from "node:child_process"
import { readdirSync, readFileSync } from "node:fs"
import { ANON_KEY, EMBED_KEY, PUSH, startApi, startDatabase } from "./stack.mjs"

const API = 54341, WEB = 3100
const env = { ...process.env, NEXT_PUBLIC_SUPABASE_URL: `http://localhost:${API}`, NEXT_PUBLIC_SUPABASE_ANON_KEY: ANON_KEY, NEXT_PUBLIC_SITE_URL: `http://localhost:${WEB}`, SUPABASE_SERVICE_ROLE_KEY: "",
  NEXT_PUBLIC_VAPID_KEY: PUSH.publicKey, VAPID_PRIVATE_KEY: PUSH.privateKey, PUSH_KEY: PUSH.key, EMBED_KEY, PUSH_TEST_ORIGIN: `http://localhost:${API}` }
const run = (args) => spawn(process.execPath, args, { stdio: "inherit", env })
const done = (child) => new Promise((ok) => child.on("exit", (code) => ok(code ?? 1)))
const next = "node_modules/next/dist/bin/next"

/** The database address is fixed when the app is built. A plain `next build` uses the real one, and tests must never touch that. */
function requireLocalBuild() {
  const dir = ".next/static", code = readdirSync(dir, { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => readFileSync(`${dir}/${f}`, "utf8")).join("\n")
  if (code.includes(env.NEXT_PUBLIC_SUPABASE_URL) && !/https:\/\/[a-z0-9]+\.supabase\.co/.test(code)) return
  console.error("Stopped: this build does not use the local test database. Run the tests without --no-build.")
  process.exit(1)
}

if (process.argv[2] === "serve") {
  requireLocalBuild()
  const db = await startDatabase({ port: 54340, dir: "e2e-db" })
  const api = await startApi({ port: API, dbPort: 54340, databaseUrl: db.url })
  const web = run([next, "start", "-p", String(WEB)])
  const stop = async () => { web.kill(); await api.stop(); await db.stop(); process.exit(0) }
  process.on("SIGINT", stop); process.on("SIGTERM", stop)
} else {
  const code = process.argv.includes("--no-build") ? 0 : await done(run([next, "build"]))
  if (!code) requireLocalBuild()
  process.exit(code || await done(run(["node_modules/@playwright/test/cli.js", "test", ...process.argv.slice(2).filter((a) => a !== "--no-build")])))
}
