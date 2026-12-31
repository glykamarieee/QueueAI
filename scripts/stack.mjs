// Local stand-in for Supabase: real Postgres, real PostgREST and a small test
// sign-in service. For development and tests only. No Docker needed.
//   npm run stack    starts it on http://localhost:54321
import EmbeddedPostgres from "embedded-postgres"
import { spawn } from "node:child_process"
import { createHmac, randomBytes, randomUUID, scryptSync } from "node:crypto"
import { existsSync, readFileSync, readdirSync, rmSync } from "node:fs"
import http from "node:http"
import path from "node:path"
import { pathToFileURL } from "node:url"
import pg from "pg"

export const JWT_SECRET = "local-test-secret-that-is-at-least-32-chars"
const root = path.resolve(import.meta.dirname, "..")
const b64 = (v) => Buffer.from(v).toString("base64url")
export function sign(claims) {
  const body = `${b64(JSON.stringify({ alg: "HS256", typ: "JWT" }))}.${b64(JSON.stringify(claims))}`
  return `${body}.${createHmac("sha256", JWT_SECRET).update(body).digest("base64url")}`
}
function verify(token) {
  const [h, p, s] = (token ?? "").split(".")
  if (!s || createHmac("sha256", JWT_SECRET).update(`${h}.${p}`).digest("base64url") !== s) return null
  const claims = JSON.parse(Buffer.from(p, "base64url"))
  return claims.exp && claims.exp < Date.now() / 1000 ? null : claims
}
export const ANON_KEY = sign({ role: "anon", iss: "local", exp: 4102444800 })

// The parts of Supabase the migrations rely on, including its broad default
// grants, so tests prove that the migrations take them away.
const PRELUDE = `
  create role anon nologin; create role authenticated nologin; create role authenticator login password 'local' noinherit;
  grant anon, authenticated to authenticator;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, password text,
    raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz default now(), created_at timestamptz default now());
  create table auth.refresh (token text primary key, user_id uuid references auth.users on delete cascade);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create publication supabase_realtime;`

export async function startDatabase({ port, dir, persistent = false }) {
  const databaseDir = path.join(root, ".local-stack", dir)
  const fresh = !existsSync(path.join(databaseDir, "PG_VERSION"))
  if (!fresh && !persistent) rmSync(databaseDir, { recursive: true, force: true }) // data this script created
  const db = new EmbeddedPostgres({ databaseDir, user: "postgres", password: "local", port, persistent,
    initdbFlags: ["--encoding=UTF8", "--locale=C"], onLog() {}, onError() {} })
  if (fresh || !persistent) await db.initialise()
  await db.start()
  const url = `postgres://postgres:local@localhost:${port}/postgres`
  if (fresh || !persistent) {
    const client = new pg.Client(url)
    await client.connect()
    await client.query(PRELUDE)
    const folder = path.join(root, "supabase", "migrations")
    for (const file of readdirSync(folder).sort()) {
      try { await client.query(readFileSync(path.join(folder, file), "utf8")) }
      catch (error) { console.error(`Migration ${file} failed at character ${error.position}: ${error.message}\n${error.where ?? ""}`); await client.end(); await db.stop(); throw error }
    }
    await client.end()
  }
  return { url, stop: () => db.stop() }
}

export async function startApi({ port, dbPort, databaseUrl }) {
  const exe = path.join(root, ".local-stack", "postgrest", process.platform === "win32" ? "postgrest.exe" : "postgrest")
  if (!existsSync(exe)) throw new Error(`Download PostgREST v14.18 from https://github.com/PostgREST/postgrest/releases and place it at ${exe}`)
  const restPort = port + 1
  const libs = path.join(root, "node_modules", "@embedded-postgres", "windows-x64", "native", "bin")
  const rest = spawn(exe, [], { stdio: ["ignore", "ignore", "pipe"], env: { ...process.env, PATH: `${libs}${path.delimiter}${process.env.PATH}`,
    PGRST_DB_URI: `postgres://authenticator:local@localhost:${dbPort}/postgres`, PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon",
    PGRST_JWT_SECRET: JWT_SECRET, PGRST_SERVER_PORT: String(restPort), PGRST_DB_MAX_ROWS: "1000" } })
  let log = ""
  rest.stderr.on("data", (d) => { log = (log + d).slice(-4000) })
  const pool = new pg.Pool({ connectionString: databaseUrl })
  const hash = (password) => scryptSync(password, "local", 32).toString("hex")
  const publicUser = (u) => ({ id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: u.email_confirmed_at,
    created_at: u.created_at, app_metadata: { provider: "email" }, user_metadata: u.raw_user_meta_data, identities: [] })
  async function session(u) {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const refresh_token = randomBytes(24).toString("hex")
    await pool.query("insert into auth.refresh values ($1, $2)", [refresh_token, u.id])
    return { access_token: sign({ sub: u.id, email: u.email, role: "authenticated", aud: "authenticated", session_id: randomUUID(), exp }),
      token_type: "bearer", expires_in: 3600, expires_at: exp, refresh_token, user: publicUser(u) }
  }
  async function auth(req, url, body) {
    const one = async (sql, args) => (await pool.query(sql, args)).rows[0]
    const current = async () => { const c = verify(req.headers.authorization?.slice(7)); return c?.sub && one("select * from auth.users where id = $1", [c.sub]) }
    if (url.pathname.endsWith("/signup")) {
      if (await one("select 1 from auth.users where email = $1", [body.email.toLowerCase()])) return [422, { code: "user_already_exists", msg: "User already registered" }]
      return [200, await session(await one("insert into auth.users (email, password, raw_user_meta_data) values ($1, $2, $3) returning *", [body.email.toLowerCase(), hash(body.password), body.data ?? {}]))]
    }
    if (url.pathname.endsWith("/token")) {
      const u = url.searchParams.get("grant_type") === "password"
        ? await one("select * from auth.users where email = $1 and password = $2", [body.email.toLowerCase(), hash(body.password)])
        : await one("select u.* from auth.users u join auth.refresh r on r.user_id = u.id where r.token = $1", [body.refresh_token])
      return u ? [200, await session(u)] : [400, { code: "invalid_credentials", msg: "Invalid login credentials" }]
    }
    if (url.pathname.endsWith("/user")) {
      const u = await current()
      if (!u) return [403, { code: "bad_jwt", msg: "invalid JWT" }]
      if (req.method === "PUT" && body.password) await pool.query("update auth.users set password = $1 where id = $2", [hash(body.password), u.id])
      return [200, publicUser(u)]
    }
    if (url.pathname.endsWith("/logout")) return [204]
    if (url.pathname.endsWith("/recover")) return [200, {}]
    return [404, { msg: "Not available in the local test stack" }]
  }
  const server = http.createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "*", "access-control-expose-headers": "*" }
    if (req.method === "OPTIONS") return res.writeHead(204, cors).end()
    const url = new URL(req.url, "http://localhost")
    try {
      if (url.pathname.startsWith("/auth/v1/")) {
        let raw = ""
        for await (const part of req) raw += part
        const [status, json] = await auth(req, url, raw ? JSON.parse(raw) : {})
        return res.writeHead(status, { ...cors, "content-type": "application/json" }).end(json && JSON.stringify(json))
      }
      if (url.pathname.startsWith("/rest/v1/")) {
        const headers = { ...req.headers, host: `localhost:${restPort}` }
        delete headers.apikey
        const upstream = http.request({ port: restPort, host: "127.0.0.1", method: req.method, path: req.url.slice("/rest/v1".length), headers }, (r) => {
          res.writeHead(r.statusCode, { ...r.headers, ...cors })
          r.pipe(res)
        })
        upstream.on("error", () => res.writeHead(502, cors).end())
        return req.pipe(upstream)
      }
      res.writeHead(404, cors).end()
    } catch (error) { res.writeHead(500, cors).end(JSON.stringify({ msg: error.message })) }
  })
  await new Promise((ok) => server.listen(port, ok))
  for (let i = 0; ; i++) {
    const ok = await fetch(`http://localhost:${port}/rest/v1/rpc/public_directory`, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${ANON_KEY}` }, body: "{}" }).then((r) => r.ok, () => false)
    if (ok) break
    if (i > 60) throw new Error(`PostgREST did not start.\n${log}`)
    await new Promise((r) => setTimeout(r, 250))
  }
  return { url: `http://localhost:${port}`, async stop() { rest.kill(); server.closeAllConnections(); server.close(); await pool.end() } }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = await startDatabase({ port: 54329, dir: "dev-db", persistent: true })
  const api = await startApi({ port: 54321, dbPort: 54329, databaseUrl: db.url })
  console.log(`Local stack ready.\nNEXT_PUBLIC_SUPABASE_URL=${api.url}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}\nDatabase: ${db.url}`)
  const stop = async () => { await api.stop(); await db.stop(); process.exit(0) }
  process.on("SIGINT", stop); process.on("SIGTERM", stop)
}
