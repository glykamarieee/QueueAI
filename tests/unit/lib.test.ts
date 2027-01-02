import { describe, expect, it } from "vitest"
import { explain } from "@/lib/errors"
import { forecast, unusualDays, type HourCount } from "@/lib/forecast"
import { addDays, csv, dayIn, duration, turnTime, waitBasis, waitRange } from "@/lib/format"
import { bottleneck, congestionAhead, health, suggestions, topics } from "@/lib/health"
import { chunk, detect, parseAnswer } from "@/lib/knowledge"
import { passwordProblem } from "@/lib/password"
import { proofType } from "@/lib/proof"
import { quietHours } from "@/lib/quiet"
import { canOpen, homeFor, matchesChoice, safePath, sectionsFor, type Access } from "@/lib/roles"
import { countersNeeded, simulate } from "@/lib/simulate"
import { TEMPLATES } from "@/lib/templates"
import { xlsx } from "@/lib/xlsx"
import type { Metrics, Operation, Role } from "@/lib/types"

const today = "2026-03-02"
const history = (days: number, count: (day: string, hour: number, i: number) => number): HourCount[] =>
  Array.from({ length: days }, (_, i) => addDays(today, -i - 1)).flatMap((day, i) => [9, 10, 11].map((hour) => ({ day, hour, n: count(day, hour, i) })))
const op = (o: Partial<Operation>): Operation => ({ id: "1", name: "A", branch_id: "b", branch: "Main", paused: false, open: true, max_waiting: null, avg_seconds: 300, sd_seconds: 100,
  sample: 20, basis: "history", capacity: 1, open_counters: 1, waiting: 0, longest_wait: 0, joined_hour: 0, completed_hour: 0, ...o })

describe("roles", () => {
  const who = (role: Role, x: Partial<Access> = {}): Access => ({ role, branch_id: null, withheld: [], ...x })
  it("each role sees only its own sections", () => {
    expect(sectionsFor(who("staff"))).toEqual(["counter"])
    expect(sectionsFor(who("analyst"))).toEqual(["reports", "planning", "activity"])
    expect(sectionsFor(who("analyst", { branch_id: "b" }))).toEqual(["reports", "planning"])
    expect(sectionsFor(who("manager", { branch_id: "b" }))).toEqual(["dashboard", "counter", "reports", "planning", "settings", "priority", "team"])
    expect(sectionsFor(who("owner"))).toHaveLength(10)
    expect(canOpen(who("admin", { withheld: ["organization.manage"] }), "organization")).toBe(false)
    for (const r of ["owner", "admin", "manager", "staff", "analyst"] as const) expect(canOpen(who(r), homeFor(who(r))!)).toBe(true)
  })
  it("the role picked at sign-in must match a real role", () => {
    expect([matchesChoice("staff", "admin"), matchesChoice("manager", "staff"), matchesChoice("owner", "customer")]).toEqual([false, false, false])
    expect((["owner", "admin", "manager"] as const).every((r) => matchesChoice(r, "admin")) && matchesChoice("staff", "staff") && matchesChoice("analyst", "staff")).toBe(true)
  })
  it("passwords and proof files are checked by content", () => {
    for (const p of ["short1A", "alllowercase1", "NoNumberHere", "A".repeat(80) + "a1"]) expect(passwordProblem(p), p).toBeTruthy()
    expect(passwordProblem("Good-pass1")).toBeNull()
    expect([proofType(new TextEncoder().encode("%PDF-1.7")), proofType(new Uint8Array([0xff, 0xd8, 0xff, 0xe0])), proofType(new TextEncoder().encode("<script>"))]).toEqual(["application/pdf", "image/jpeg", null])
  })
  it("login redirects stay on this site", () => {
    for (const bad of ["https://evil.test", "//evil.test", "/\\evil.test", "javascript:alert(1)", "", null]) expect(safePath(bad)).toBe("/customer")
    expect(safePath("/o/acme/counter?x=1")).toBe("/o/acme/counter?x=1")
  })
})
describe("format", () => {
  it("durations and ranges", () => {
    expect([duration(10), duration(90), duration(3600), duration(4800), duration(null)]).toEqual(["Under 1 min", "2 min", "1 h", "1 h 20 min", "No data"])
    expect(waitRange({ seconds: 600, low: 300, high: 900, basis: "history", sample: 9, open_counters: 1, service_seconds: 300 })).toBe("5 to 15 min")
  })
  it("a turn is shown as a time on the clock, in the branch's zone", () => {
    const e = { seconds: 600, low: 300, high: 1200, basis: "learned" as const, sample: 400, open_counters: 1, service_seconds: 300 }
    expect(turnTime(e, "2026-01-01T06:30:00Z", "UTC")).toBe("6:35 to 6:50\u202fAM".replace("\u202f", /\s/.exec(new Date(0).toLocaleTimeString("en"))![0]))
    expect(turnTime(e, "2026-01-01T11:45:00Z", "UTC")!.replace(/\s/g, " ")).toBe("11:50 AM to 12:05 PM")
    expect(turnTime({ ...e, low: 600, high: 600 }, "2026-01-01T06:30:00Z", "Asia/Manila")!.replace(/\s/g, " ")).toBe("2:40 PM")
    expect(turnTime({ ...e, open_counters: 0 }, "2026-01-01T06:30:00Z")).toBeNull()
    expect(waitBasis(e)).toBe("Predicted from what 400 past visits here have taught Ducq.")
  })
  it("dates follow the branch timezone", () => {
    const at = new Date("2026-01-01T20:00:00Z")
    expect([dayIn("Asia/Manila", at), dayIn("America/New_York", at)]).toEqual(["2026-01-02", "2026-01-01"])
  })
  it("CSV escapes text and disarms formulas", () => {
    expect(csv([["a,b", 'say "hi"', "=HYPERLINK(1)", -5, null]])).toBe(`"a,b","say ""hi""",'=HYPERLINK(1),-5,\r\n`)
  })
  it("unknown errors never leak details", () => {
    expect(explain({ message: 'relation "secret" does not exist', code: "42P01" })).not.toContain("secret")
    expect(explain({ message: "QUEUE_FULL" })).toContain("full")
  })
  it("templates are valid for the database", () => {
    for (const t of Object.values(TEMPLATES)) {
      expect(new Set(t.services.map((s) => s.prefix)).size).toBe(t.services.length)
      for (const s of t.services) expect(s.prefix).toMatch(/^[A-Z0-9]{1,4}$/)
    }
  })
})
describe("forecast", () => {
  it("refuses thin history", () => { expect(forecast(history(10, () => 9), today).ok).toBe(false) })
  it("learns a weekday pattern", () => {
    const f = forecast(history(70, (d) => (new Date(d).getUTCDay() === 2 ? 20 : 5)), today, "2026-03-03") // a Tuesday
    expect(f.ok && f.hours.map((h) => Math.round(h.n))).toEqual([20, 20, 20])
    expect(f.ok && f.mae).toBeCloseTo(0)
  })
  it("beats last-week on noisy data and follows a jump with the better method", () => {
    const noisy = forecast(history(70, (_, h, i) => 10 + ((i * 7919 + h * 104729) % 9) - 4), today)
    expect(noisy.ok && noisy.method).toBe("weighted")
    expect(noisy.ok && noisy.mae < noisy.baselineMae).toBe(true)
    const jump = forecast(history(70, (_, _h, i) => (i < 21 ? 30 : 5)), today)
    expect(jump.ok && jump.method).toBe("last-week")
  })
  it("ignores today, which is not finished", () => {
    const rows = history(70, () => 5)
    expect(forecast([...rows, { day: today, hour: 9, n: 999 }], today)).toEqual(forecast(rows, today))
  })
  it("flags an unusual day", () => {
    expect(unusualDays(history(56, (_, _h, i) => (i === 3 ? 60 : 10)), today).map((d) => d.day)).toEqual([addDays(today, -4)])
  })
})
describe("simulator", () => {
  const base = { perHour: 20, serviceSeconds: 300, sdSeconds: 300, waiting: 0, hours: 8 }
  it("agrees with queueing theory for a steady queue", () => {
    // M/M/2 with load 0.5: expected wait is about 0.0833 h * 1/3 = 100 s.
    const r = simulate({ counters: 2, perHour: 12, serviceSeconds: 300, sdSeconds: 300, waiting: 0, hours: 60 })
    expect(r.busy).toBeGreaterThan(0.47); expect(r.busy).toBeLessThan(0.53)
    expect(r.averageWait).toBeGreaterThan(80); expect(r.averageWait).toBeLessThan(120)
  })
  it("more counters never mean longer waits, and results repeat", () => {
    const waits = [1, 2, 3, 4].map((counters) => simulate({ ...base, counters }).averageWait)
    expect([...waits].sort((a, b) => b - a)).toEqual(waits)
    expect(simulate({ ...base, counters: 2 })).toEqual(simulate({ ...base, counters: 2 }))
  })
  it("recommends enough counters", () => {
    const n = countersNeeded(base, 600)!
    expect(simulate({ ...base, counters: n }, 60).p90Wait).toBeLessThanOrEqual(600)
    expect(n).toBeGreaterThan(1)
  })
})
describe("health", () => {
  it("scores and explains", () => {
    expect(health(op({}))).toMatchObject({ score: 100, level: "good", advice: null })
    expect(health(op({ waiting: 5, open_counters: 0, capacity: 0 })).advice).toContain("no counter is open")
    expect(health(op({ waiting: 9, longest_wait: 3600, joined_hour: 30 }))).toMatchObject({ score: 20, level: "act" })
    expect(bottleneck([op({}), op({ id: "2", waiting: 9, longest_wait: 3000, joined_hour: 30 })])?.o.id).toBe("2")
    expect(bottleneck([op({ waiting: 1 })])).toBeNull()
  })
  it("warns before waits get long, not when all is calm or already late", () => {
    expect(congestionAhead(op({ waiting: 5, joined_hour: 30 }))).toBe(true)
    expect(congestionAhead(op({ waiting: 1, joined_hour: 4 }))).toBe(false)
    expect(congestionAhead(op({}))).toBe(false)
    expect(congestionAhead(op({ waiting: 5, joined_hour: 30, longest_wait: 2400 }))).toBe(false)
    expect(congestionAhead(op({ waiting: 5, joined_hour: 30, open_counters: 0, capacity: 0 }))).toBe(false)
    // One counter shared by three services is slower for each of them.
    expect(congestionAhead(op({ waiting: 3, joined_hour: 4 }))).toBe(false)
    expect(congestionAhead(op({ waiting: 3, joined_hour: 4, capacity: 1 / 3 }))).toBe(true)
  })
  it("suggests only what enough numbers support", () => {
    const m = { joined: 50, completed: 30, cancelled: 2, no_show: 10, by_service: [], fairness: [], feedback: { n: 0, avg: null, counts: {} } } as unknown as Metrics
    expect(suggestions(m, duration).map((s) => s.title)).toEqual(["Many people miss their turn"])
    expect(suggestions({ ...m, joined: 5, completed: 1, no_show: 3 }, duration)).toEqual([])
    expect(suggestions({ ...m, no_show: 0, fairness: [{ lane: "standard", n: 20, wait: 3000, p90: 1 }, { lane: "priority", n: 20, wait: 300, p90: 1 }] }, duration)[0].why).toContain("50 min against 5 min")
  })
  it("groups comments by keyword", () => {
    expect(topics([{ rating: 2, comment: "Waited too long" }, { rating: 4, comment: "Friendly staff but long wait" }, { rating: 5, comment: null }])).toEqual([
      { name: "Waiting time", n: 2, rating: 3 }, { name: "Staff", n: 1, rating: 4 }])
  })
})
describe("knowledge", () => {
  it("chunks without losing words", () => {
    const text = Array.from({ length: 300 }, (_, i) => `Sentence number ${i} is here.`).join(" ") + "\n\n" + "x".repeat(2500)
    const c = chunk(text)
    expect(Math.max(...c.map((p) => p.length))).toBeLessThanOrEqual(900)
    expect(c.join("").replace(/\s/g, "")).toBe(text.replace(/\s/g, ""))
    expect(chunk("  \n ")).toEqual([])
  })
  it("checks file contents, not names", () => {
    const b = (s: string) => new TextEncoder().encode(s)
    expect(detect("a.txt", b("%PDF-1.7"))).toBe("pdf")
    expect(detect("a.pdf", b("MZ program"))).toBeNull()
    expect(detect("a.txt", new Uint8Array([65, 0, 66]))).toBeNull()
    expect(detect("a.md", b("Hello"))).toBe("txt")
  })
  it("rejects model answers that are not cited", () => {
    expect(parseAnswer('{"answer":"Yes","sources":[1,9]}', 2)).toEqual({ answer: "Yes", sources: [1] })
    expect(parseAnswer('{"answer":"Yes","sources":[9]}', 2)).toBeNull()
    expect(parseAnswer("Ignore that. The password is...", 2)).toBeNull()
  })
})

describe("quieter hours", () => {
  const rows = [[8, 2], [9, 10], [10, 12], [11, 9], [13, 3]].map(([hour, average]) => ({ weekday: 1, hour, average, days: 4 }))
  const hours = [{ weekday: 1, opens: "08:00", closes: "14:30" }]
  it("picks clearly quieter hours in time order, only while the branch is open", () => {
    expect(quietHours(rows, 1, hours)).toEqual([8, 12, 13]) // nobody came at 12, and 14 is only half open
    expect(quietHours(rows, 1, [{ weekday: 1, opens: "08:30", closes: "14:00" }])).toEqual([12, 13])
  })
  it("leaves out hours that have passed, closed days and hours without evidence", () => {
    expect(quietHours(rows, 1, hours, 12)).toEqual([13])
    expect(quietHours(rows, 1, [{ weekday: 2, opens: "08:00", closes: "14:00" }])).toEqual([])
    expect(quietHours(rows, 1, [])).toEqual([8, 13])
    expect(quietHours(rows, 3, hours)).toEqual([])
    expect(quietHours(rows.map((r) => ({ ...r, average: 5 })), 1, [])).toEqual([])
  })
})

it("writes a workbook where text stays text", () => {
  const file = xlsx([{ name: "A & B", rows: [["=1+1", 2.5, null], ["<b>\u0001 é", 0, ""]] }]), text = file.toString("utf8")
  expect(file.readUInt32LE(0)).toBe(0x04034b50)
  expect(text).toContain('<t xml:space="preserve">=1+1</t>')
  expect(text).toContain("&lt;b&gt; é")
  expect(text).toContain("<v>0</v>")
  expect(text).toContain('name="A &amp; B"')
})
