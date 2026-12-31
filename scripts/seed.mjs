// Fills the LOCAL stack with clearly labelled demo data. Run "npm run stack" first.
// It has a fixed local address on purpose, so it can never write to a hosted database.
//   npm run seed
import { randomUUID, scryptSync } from "node:crypto"
import pg from "pg"

const PASSWORD = "Demo-pass-123"
/** Same as in scripts/stack.mjs, whose sign-in is for tests only. */
const hash = (password) => scryptSync(password, "local", 32).toString("hex")
const db = new pg.Client("postgres://postgres:local@localhost:54329/postgres")
try { await db.connect() } catch { console.error('The local stack is not running. Start it with "npm run stack" in another window.'); process.exit(1) }
const q = async (sql, args) => (await db.query(sql, args)).rows
if ((await q("select 1 from organizations where name = 'Demo Clinic (sample data)'")).length) { console.log("The demo data is already there."); await db.end(); process.exit(0) }

await db.query("begin")
const people = {}
for (const [role, name] of Object.entries({ owner: "Demo Owner", admin: "Demo Admin", manager: "Demo Manager", staff: "Demo Staff", analyst: "Demo Analyst", customer: "Demo Customer", superadmin: "Demo Super Admin" })) {
  const [{ id }] = await q("insert into auth.users (email, password, raw_user_meta_data, email_confirmed_at) values ($1, $2, $3, now()) returning id", [`${role}@example.test`, hash(PASSWORD), { full_name: name }])
  people[role] = id
}
await q("insert into platform_admins (user_id) values ($1)", [people.superadmin])
await q("select set_config('request.jwt.claims', $1, true)", [JSON.stringify({ sub: people.owner, role: "authenticated" })])
const [{ slug }] = await q("select create_organization($1, 'healthcare', 'UTC', 'Main branch', $2) slug", ["Demo Clinic (sample data)", JSON.stringify([{ name: "Consultation", prefix: "C", minutes: 8 }, { name: "Laboratory", prefix: "L", minutes: 5 }])])
const [org] = await q("select id from organizations where slug = $1", [slug])
const [branch] = await q("select id, join_code from branches where organization_id = $1", [org.id])
for (const role of ["admin", "manager", "staff", "analyst"]) await q("insert into organization_memberships (organization_id, user_id, role, branch_id) values ($1, $2, $3, $4)", [org.id, people[role], role, role === "manager" || role === "staff" ? branch.id : null])
await q("select save_document($1, 'What to bring (sample)', 'text', true, $2)", [org.id, ["Bring one valid ID and your appointment slip. Laboratory patients should not eat for 8 hours before the test."]])

// Six weeks of made-up visits, busier on Mondays and mid-morning. The same numbers every time.
let seed = 7
const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647
const services = await q("select id, prefix, default_minutes from services where organization_id = $1 order by prefix", [org.id])
let visits = 0
for (let ago = 42; ago >= 1; ago--) {
  const day = new Date(Date.now() - ago * 86_400_000).toISOString().slice(0, 10), weekday = new Date(`${day}T00:00:00Z`).getUTCDay()
  if (weekday === 0) continue
  for (const s of services) {
    let number = 0
    for (let hour = 8; hour < 17; hour++) {
      const joining = Math.round((weekday === 1 ? 5 : 3) * (hour >= 9 && hour <= 11 ? 1.5 : 0.8) * (0.6 + random() * 0.8))
      for (let i = 0; i < joining; i++) {
        const joined = Date.parse(`${day}T00:00:00Z`) + (hour * 60 + (i * 60) / joining) * 60_000
        const wait = (3 + random() * 20) * 60_000, length = Number(s.default_minutes) * (0.6 + random() * 0.8) * 60_000, missed = random() < 0.06
        const t = (ms) => new Date(ms).toISOString()
        number++; visits++
        await q(`insert into tickets (organization_id, branch_id, service_id, origin_service_id, number, label, service_day, source, status, access_token, created_at, sort_at, first_called_at, called_at, started_at, finished_at, call_count, served_by, predicted_seconds, predicted_low, predicted_high, baseline_seconds, prediction_basis)
          values ($1, $2, $3, $3, $4, $5, $6, 'web', $7, $8, $9, $9, $10, $10, $11, $12, 1, $13, $14, $15, $16, $17, 'typical')`,
        [org.id, branch.id, s.id, number, `${s.prefix}-${String(number).padStart(3, "0")}`, day, missed ? "no_show" : "completed", randomUUID().replaceAll("-", ""), t(joined), t(joined + wait),
          missed ? null : t(joined + wait), t(joined + wait + (missed ? 180_000 : length)), people.staff, Math.round(wait / 1000 * (0.7 + random() * 0.6)), 60, 1800, 900])
      }
    }
  }
}
await db.query("commit")
await db.end()
console.log(`Demo data added: ${visits} made-up visits.
Sign in with owner, admin, manager, staff, analyst, customer or superadmin @example.test
Password for all of them: ${PASSWORD} (local only)
Dashboard: /o/${slug}/dashboard   Customer page: /b/${branch.join_code}`)
