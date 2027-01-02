// Local stand-in for Supabase: real Postgres, real PostgREST and a small test
// sign-in service. For development and tests only. No Docker needed.
//   npm run stack    starts it on http://localhost:54321
import EmbeddedPostgres from "embedded-postgres"
import { spawn } from "node:child_process"
import { createECDH, createHash, createHmac, randomBytes, randomUUID, scryptSync } from "node:crypto"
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
/** For made-up test passwords only. Supabase itself uses bcrypt. */
export const hash = (password) => scryptSync(password, "local", 32).toString("hex")
export const ANON_KEY = sign({ role: "anon", iss: "local", exp: 4102444800 })

/** Alert keys made from a fixed text. For the local stack only: the real site has its own secret ones. */
const local = createECDH("prime256v1"); local.setPrivateKey(createHash("sha256").update("local alert key").digest())
export const PUSH = { publicKey: local.getPublicKey("base64url"), privateKey: local.getPrivateKey("base64url"), key: "local-push-key" }
export const EMBED_KEY = "local-embed-key"

// The parts of Supabase the migrations rely on, including its broad default
// grants, so tests prove that the migrations take them away.
const PRELUDE = `
  create role anon nologin; create role authenticated nologin; create role authenticator login password 'local' noinherit;
  grant anon, authenticated to authenticator;
  create schema auth; grant usage on schema auth to anon, authenticated;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text unique not null, password text,
    raw_user_meta_data jsonb default '{}', email_confirmed_at timestamptz, created_at timestamptz default now());
  create table auth.codes (code text primary key, user_id uuid references auth.users on delete cascade, challenge text);
  create table auth.refresh (token text primary key, user_id uuid references auth.users on delete cascade);
  create function auth.uid() returns uuid language sql stable as $$ select nullif(nullif(current_setting('request.jwt.claims', true), '')::json ->> 'sub', '')::uuid $$;
  alter default privileges in schema public grant all on tables to anon, authenticated;
  alter default privileges in schema public grant all on functions to anon, authenticated;
  grant usage on schema public to anon, authenticated;
  create publication supabase_realtime;
  create schema storage; grant usage on schema storage to anon, authenticated;
  create table storage.buckets (id text primary key, name text, public boolean default false, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets, name text, owner uuid default auth.uid(), unique (bucket_id, name));
  alter table storage.objects enable row level security; grant all on storage.objects to anon, authenticated;`

// The local Postgres has no pgvector build for Windows. This stands in for the few parts the migrations use, with the same results.
const VECTOR = `create schema if not exists extensions; grant usage on schema extensions to anon, authenticated;
  create domain extensions.vector as real[];
  create function extensions.vector_dims(real[]) returns int language sql immutable as $$ select coalesce(array_length($1, 1), 0) $$;
  create function extensions.cosine_distance(real[], real[]) returns float language sql immutable as $$
    select 1 - sum(a::float * b) / nullif(sqrt(sum(a::float * a)) * sqrt(sum(b::float * b)), 0) from unnest($1, $2) u(a, b) $$;
  create operator extensions.<=> (leftarg = real[], rightarg = real[], function = extensions.cosine_distance);`
const withVector = (sql) => sql.replace(/create extension if not exists vector with schema extensions;/, () => VECTOR)

/** A tiny stand-in for the meaning model: words about the same thing point the same way. */
const IDEAS = ["open opening hours time times schedule monday friday", "pay payment cashier money bill", "id identification card papers", "park parking car vehicle"].map((x) => x.split(" "))
export function standInMeaning(text) {
  const v = new Array(384).fill(0)
  for (const w of new Set(text.toLowerCase().match(/[a-z]+/g) ?? [])) {
    const idea = IDEAS.findIndex((i) => i.includes(w))
    if (idea >= 0) v[idea] = 1; else v[10 + createHash("sha256").update(w).digest().readUInt16BE(0) % 370] += 0.1
  }
  const size = Math.hypot(...v) || 1
  return v.map((x) => x / size)
}

export async function startDatabase({ port, dir, persistent = false }) {
  const databaseDir = path.join(root, ".local-stack", dir)
  const fresh = !existsSync(path.join(databaseDir, "PG_VERSION"))
  if (!fresh && !persistent) rmSync(databaseDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }) // data this script created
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
      try { await client.query(withVector(readFileSync(path.join(folder, file), "utf8"))) }
      catch (error) { console.error(`Migration ${file} failed at character ${error.position}: ${error.message}\n${error.where ?? ""}`); await client.end(); await db.stop(); throw error }
    }
    await client.query("insert into private.push_key (hash) values ($1)", [createHash("sha256").update(PUSH.key).digest("hex")])
    await client.end()
  }
  const stop = async () => {
    // Windows can hold the folder for a moment after the database has ended, so deleting it is tried again.
    try { await db.stop() } catch (error) { if (!["EBUSY", "ENOTEMPTY", "EPERM"].includes(error.code)) throw error; rmSync(databaseDir, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }) }
  }
  return { url, stop }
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
    // Emails are kept in memory, where tests read them at /test/outbox.
    const mail = async (u, kind) => {
      const code = randomBytes(16).toString("hex")
      await pool.query("insert into auth.codes values ($1, $2, $3)", [code, u.id, body.code_challenge ?? null])
      const link = new URL(url.searchParams.get("redirect_to") ?? "http://localhost:3000")
      link.searchParams.set("code", code)
      outbox.push({ to: u.email, kind, link: link.href })
    }
    if (url.pathname.endsWith("/signup")) {
      const found = await one("select * from auth.users where email = $1", [body.email.toLowerCase()])
      // Like Supabase: an existing address gets a normal-looking reply with no identities.
      if (found) return [200, { ...publicUser({ ...found, id: randomUUID() }), identities: [] }]
      const u = await one("insert into auth.users (email, password, raw_user_meta_data) values ($1, $2, $3) returning *", [body.email.toLowerCase(), hash(body.password), body.data ?? {}])
      await mail(u, "confirm")
      return [200, { ...publicUser(u), identities: [{ provider: "email" }] }]
    }
    if (url.pathname.endsWith("/recover")) {
      const u = await one("select * from auth.users where email = $1", [body.email.toLowerCase()])
      if (u) await mail(u, "recover")
      return [200, {}]
    }
    if (url.pathname.endsWith("/resend")) {
      const u = await one("select * from auth.users where email = $1 and email_confirmed_at is null", [body.email.toLowerCase()])
      if (u) await mail(u, "confirm")
      return [200, {}]
    }
    if (url.pathname.endsWith("/verify")) {
      const c = await one("delete from auth.codes where code = $1 returning *", [body.token_hash])
      return c ? [200, await session(await one("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1 returning *", [c.user_id]))] : [403, { code: "otp_expired", msg: "expired" }]
    }
    if (url.pathname.endsWith("/token") && url.searchParams.get("grant_type") === "pkce") {
      const c = await one("delete from auth.codes where code = $1 returning *", [body.auth_code])
      if (!c || createHash("sha256").update(body.code_verifier ?? "").digest("base64url") !== c.challenge) return [400, { code: "bad_code_verifier", msg: "invalid code" }]
      return [200, await session(await one("update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()) where id = $1 returning *", [c.user_id]))]
    }
    if (url.pathname.endsWith("/token")) {
      const u = url.searchParams.get("grant_type") === "password"
        ? await one("select * from auth.users where email = $1 and password = $2", [body.email.toLowerCase(), hash(body.password)])
        : await one("select u.* from auth.users u join auth.refresh r on r.user_id = u.id where r.token = $1", [body.refresh_token])
      if (u && !u.email_confirmed_at) return [400, { code: "email_not_confirmed", msg: "Email not confirmed" }]
      return u ? [200, await session(u)] : [400, { code: "invalid_credentials", msg: "Invalid login credentials" }]
    }
    if (url.pathname.endsWith("/user")) {
      const u = await current()
      if (!u) return [403, { code: "bad_jwt", msg: "invalid JWT" }]
      if (req.method === "PUT" && body.password) await pool.query("update auth.users set password = $1 where id = $2", [hash(body.password), u.id])
      return [200, publicUser(u)]
    }
    if (url.pathname.endsWith("/logout")) {
      const u = await current()
      if (u && url.searchParams.get("scope") !== "local") await pool.query("delete from auth.refresh where user_id = $1", [u.id])
      return [204]
    }
    return [404, { msg: "Not available in the local test stack" }]
  }
  const outbox = [], files = new Map(), alerts = []
  /** Private files. Every request is checked by the real storage policies, as the caller. */
  async function storage(req, url) {
    const [, action, rest] = url.pathname.match(/^\/storage\/v1\/object\/(?:(sign)\/)?(.*)$/) ?? []
    if (!rest) return [404, { message: "not found" }]
    const [bucket, ...parts] = decodeURIComponent(rest).split("/"), name = parts.join("/")
    if (action && req.method === "GET") {
      const file = verify(url.searchParams.get("token"))?.url === `${bucket}/${name}` && files.get(name)
      return file ? [200, file.data, file.type] : [400, { message: "invalid signature" }]
    }
    const chunks = []
    for await (const c of req) chunks.push(c)
    let data = Buffer.concat(chunks), type = req.headers["content-type"] ?? ""
    if (type.startsWith("multipart/")) {
      for (const [, value] of await new Response(data, { headers: { "content-type": type } }).formData()) if (typeof value !== "string") { type = value.type; data = Buffer.from(await value.arrayBuffer()) }
    }
    const claims = verify(req.headers.authorization?.slice(7)) ?? { role: "anon" }
    const c = await pool.connect()
    try {
      await c.query("begin")
      await c.query("select set_config('request.jwt.claims', $1, true)", [JSON.stringify(claims)])
      await c.query(`set local role ${claims.sub ? "authenticated" : "anon"}`)
      let out
      if (req.method === "DELETE") {
        const names = JSON.parse(data.toString()).prefixes
        const { rows } = await c.query("delete from storage.objects where bucket_id = $1 and name = any ($2) returning name", [bucket, names])
        rows.forEach((r) => files.delete(r.name))
        out = [200, rows]
      } else if (action) {
        const { rows } = await c.query("select 1 from storage.objects where bucket_id = $1 and name = $2", [bucket, name])
        out = rows.length ? [200, { signedURL: `/object/sign/${bucket}/${name}?token=${sign({ url: `${bucket}/${name}`, exp: Math.floor(Date.now() / 1000) + JSON.parse(data.toString()).expiresIn })}` }] : [400, { message: "Object not found" }]
      } else {
        const { rows: [b] } = await pool.query("select * from storage.buckets where id = $1", [bucket])
        if (data.length > b.file_size_limit || !b.allowed_mime_types.includes(type)) out = [400, { message: "file not allowed" }]
        else { await c.query("insert into storage.objects (bucket_id, name) values ($1, $2)", [bucket, name]); files.set(name, { data, type }); out = [200, { Key: `${bucket}/${name}`, path: name }] }
      }
      await c.query("commit")
      return out
    } catch (error) { await c.query("rollback"); return [403, { message: error.message }] } finally { c.release() }
  }
  const server = http.createServer(async (req, res) => {
    const cors = { "access-control-allow-origin": req.headers.origin ?? "*", "access-control-allow-headers": req.headers["access-control-request-headers"] ?? "*",
      "access-control-allow-methods": "*", "access-control-expose-headers": "*", "x-supabase-api-version": "2024-01-01" }
    if (req.method === "OPTIONS") return res.writeHead(204, cors).end()
    const url = new URL(req.url, "http://localhost")
    try {
      if (url.pathname.startsWith("/auth/v1/")) {
        let raw = ""
        for await (const part of req) raw += part
        const [status, json] = await auth(req, url, raw ? JSON.parse(raw) : {})
        return res.writeHead(status, { ...cors, "content-type": "application/json" }).end(json && JSON.stringify(json))
      }
      if (url.pathname === "/functions/v1/embed") {
        let raw = ""
        for await (const part of req) raw += part
        if (req.headers["x-embed-key"] !== EMBED_KEY) return res.writeHead(403, cors).end()
        return res.writeHead(200, { ...cors, "content-type": "application/json" }).end(JSON.stringify({ vectors: JSON.parse(raw).texts.map(standInMeaning) }))
      }
      if (url.pathname === "/test/outbox") return res.writeHead(200, { ...cors, "content-type": "application/json" }).end(JSON.stringify(outbox))
      // Stands in for a browser's alert service. An address with "gone" in it answers as if the browser had removed the device.
      if (url.pathname.startsWith("/test/push")) {
        if (req.method === "GET") return res.writeHead(200, { ...cors, "content-type": "application/json" }).end(JSON.stringify(alerts))
        const parts = []
        for await (const part of req) parts.push(part)
        alerts.push({ path: url.pathname, body: Buffer.concat(parts).toString("base64"), authorization: req.headers.authorization, ttl: req.headers.ttl, urgency: req.headers.urgency })
        return res.writeHead(url.pathname.includes("gone") ? 410 : url.pathname.includes("busy") ? 503 : 201, cors).end()
      }
      if (url.pathname.startsWith("/storage/v1/")) {
        const [status, value, type] = await storage(req, url)
        return res.writeHead(status, { ...cors, "content-type": type ?? "application/json" }).end(type ? value : JSON.stringify(value))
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

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const db = await startDatabase({ port: 54329, dir: "dev-db", persistent: true })
  const api = await startApi({ port: 54321, dbPort: 54329, databaseUrl: db.url })
  console.log(`Local stack ready.\nNEXT_PUBLIC_SUPABASE_URL=${api.url}\nNEXT_PUBLIC_SUPABASE_ANON_KEY=${ANON_KEY}\nDatabase: ${db.url}`)
  const stop = async () => { await api.stop(); await db.stop(); process.exit(0) }
  process.on("SIGINT", stop); process.on("SIGTERM", stop)
}
