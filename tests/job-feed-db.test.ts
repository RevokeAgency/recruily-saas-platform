import { execFileSync } from "node:child_process"
import { beforeAll, describe, expect, it } from "vitest"

// Outbound, Etappe 1: Migration 044 gegen eine echte Postgres-Datenbank.
// Läuft nur mit REVY_TEST_PG, etwa
//   REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-feed-db.test.ts
// Eigene Datenbank, damit der Test parallel zu revy-db laufen kann. Nie gegen Produktion richten.

const CONN = process.env.REVY_TEST_PG
const DB = "revetly_feed_test"
const A = "aaaaaaaa-1111-4000-8000-00000000000a"
const B = "bbbbbbbb-2222-4000-8000-00000000000b"
const TEAM_A = "cccccccc-3333-4000-8000-0000000000a2"
const TOKEN_A = "A".repeat(43)
const TOKEN_B = "b_-".repeat(14) + "b"

function psql(sql: string): string {
  return execFileSync("psql", [`${CONN} dbname=${DB}`, "-qtA", "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    encoding: "utf8",
    input: sql,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim()
}
const as = (user: string, sql: string) =>
  psql(`begin; set local role authenticated; set local request.jwt.claim.sub = '${user}';\n${sql};\ncommit;`)
const asAnon = (sql: string) => psql(`begin; set local role anon;\n${sql};\ncommit;`)
const asService = (sql: string) => psql(`begin; set local role service_role;\n${sql};\ncommit;`)
function fails(fn: () => unknown): string {
  try {
    fn()
  } catch (e) {
    return String((e as { stderr?: string }).stderr || e)
  }
  throw new Error("Abfrage hätte scheitern müssen")
}

const run = CONN ? describe : describe.skip

run("Migration 044 (Postgres)", () => {
  beforeAll(() => {
    execFileSync("bash", ["tests/db/setup-db.sh", CONN!], { stdio: "pipe", env: { ...process.env, REVY_TEST_DB: DB } })
    execFileSync("psql", [`${CONN} dbname=${DB}`, "-q", "-v", "ON_ERROR_STOP=1", "-f", "tests/db/revy-seed.sql"], { stdio: "pipe" })
    asService(`insert into public.workspace_feed_tokens (workspace_id, token, created_by) values
      ('${A}', '${TOKEN_A}', '${A}'), ('${B}', '${TOKEN_B}', '${B}')`)
  }, 120_000)

  describe("Feed-Token", () => {
    it("jeder Arbeitsbereich sieht nur den eigenen, Teammitglieder den ihres Arbeitsbereichs", () => {
      expect(as(A, "select token from public.workspace_feed_tokens")).toBe(TOKEN_A)
      expect(as(B, "select token from public.workspace_feed_tokens")).toBe(TOKEN_B)
      expect(as(TEAM_A, "select token from public.workspace_feed_tokens")).toBe(TOKEN_A)
      expect(as(B, `select count(*) from public.workspace_feed_tokens where token = '${TOKEN_A}'`)).toBe("0")
    })

    it("anonym nicht lesbar, angemeldet nicht schreibbar", () => {
      expect(fails(() => asAnon("select token from public.workspace_feed_tokens"))).toMatch(/permission denied/)
      expect(fails(() => as(A, `insert into public.workspace_feed_tokens (workspace_id, token) values ('${A}', '${"x".repeat(43)}')`))).toMatch(/permission denied/)
      expect(fails(() => as(A, "update public.workspace_feed_tokens set revoked_at = now()"))).toMatch(/permission denied/)
      expect(fails(() => as(B, `delete from public.workspace_feed_tokens where token = '${TOKEN_A}'`))).toMatch(/permission denied/)
    })

    it("Format erzwungen, höchstens ein aktiver Token je Arbeitsbereich", () => {
      expect(fails(() => asService(`insert into public.workspace_feed_tokens (workspace_id, token) values ('${A}', 'kurz')`))).toMatch(/check/)
      expect(fails(() => asService(`insert into public.workspace_feed_tokens (workspace_id, token) values ('${A}', '${"z".repeat(43)}')`))).toMatch(/duplicate key/)
      asService(`update public.workspace_feed_tokens set revoked_at = now() where token = '${TOKEN_A}'`)
      asService(`insert into public.workspace_feed_tokens (workspace_id, token) values ('${A}', '${"z".repeat(43)}')`)
      expect(as(A, "select count(*) from public.workspace_feed_tokens where revoked_at is null")).toBe("1")
    })
  })

  describe("Veröffentlichung", () => {
    it("Bestand und neue offene Stellen: veröffentlicht, 60 Tage gültig", () => {
      expect(psql("select count(*) from public.jobs where is_active and (published_at is null or valid_through is null)")).toBe("0")
      const id = as(A, `insert into public.jobs (user_id, created_by, title, company) values ('${A}', '${A}', 'Neu', 'A GmbH') returning id`)
      expect(psql(`select published_at is not null, round(extract(epoch from valid_through - published_at) / 86400) from public.jobs where id = '${id}'`)).toBe("t|60")
    })

    it("wiedereröffnete abgelaufene Stelle läuft neu 60 Tage, Ende vor Beginn geht nicht", () => {
      const id = "10000000-0000-0000-0000-00000000000a"
      psql(`update public.jobs set is_active = false, published_at = now() - interval '90 days', valid_through = now() - interval '1 day' where id = '${id}'`)
      psql(`update public.jobs set is_active = true where id = '${id}'`)
      expect(psql(`select valid_through > now() + interval '59 days' from public.jobs where id = '${id}'`)).toBe("t")
      expect(fails(() => psql(`update public.jobs set valid_through = published_at - interval '1 day' where id = '${id}'`))).toMatch(/check/)
    })

    it("Strukturfelder werden geprüft", () => {
      const id = "10000000-0000-0000-0000-00000000000a"
      for (const set of ["employment_types = '{FULLTIME}'", "remote_percent = 101", "address_country = 'at'", "salary_min = 5000, salary_max = 4000", "salary_period = 'MONAT'"]) {
        expect(fails(() => psql(`update public.jobs set ${set} where id = '${id}'`)), set).toMatch(/check/)
      }
    })

    it("externe Kennung ist nur je Arbeitsbereich eindeutig", () => {
      psql(`update public.jobs set external_ref = 'REQ-1' where id = '10000000-0000-0000-0000-00000000000a'`)
      psql(`update public.jobs set external_ref = 'REQ-1' where id = '10000000-0000-0000-0000-00000000000b'`)
      expect(fails(() => psql(`update public.jobs set external_ref = 'REQ-1' where id = '10000000-0000-0000-0000-0000000000ac'`))).toMatch(/duplicate key/)
    })

    it("Bewerbungsquelle nur im erlaubten Format", () => {
      expect(fails(() => psql("update public.job_candidates set source_channel = 'Böse Quelle' where true"))).toMatch(/check/)
    })
  })
})
