import { execFileSync } from "node:child_process"
import { beforeAll, describe, expect, it } from "vitest"

// Migration 047 (Zustimmungen zu AGB und AVV) gegen eine echte Postgres-
// Datenbank. Läuft nur mit REVY_TEST_PG, wie tests/revy-db.test.ts:
//   REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/legal-db.test.ts
// Baut eine eigene Datenbank aus allen Migrationen. Nie gegen Produktion richten.

const CONN = process.env.REVY_TEST_PG
const DB = "revetly_test_legal"
const U = "dddddddd-4444-4000-8000-00000000000d"
const V = "eeeeeeee-5555-4000-8000-00000000000e"

function psql(sql: string): string {
  return execFileSync("psql", [`${CONN} dbname=${DB}`, "-qtA", "-v", "ON_ERROR_STOP=1", "-f", "-"], {
    encoding: "utf8",
    input: sql,
    stdio: ["pipe", "pipe", "pipe"],
  }).trim()
}

function as(user: string, sql: string): string {
  return psql(`begin; set local role authenticated; set local request.jwt.claim.sub = '${user}';\n${sql};\ncommit;`)
}

function fails(fn: () => unknown): string {
  try {
    fn()
  } catch (e) {
    return String((e as { stderr?: string }).stderr || e)
  }
  throw new Error("Abfrage hätte scheitern müssen")
}

const run = CONN ? describe : describe.skip

run("Zustimmungen (Migration 047)", () => {
  beforeAll(() => {
    execFileSync("bash", ["tests/db/setup-db.sh", CONN!], { stdio: "pipe", env: { ...process.env, REVY_TEST_DB: DB } })
  }, 120_000)

  it("übernimmt die Fassungen aus der Registrierung mit dem Zeitpunkt der Registrierung", () => {
    psql(`insert into auth.users (id, email, created_at, raw_user_meta_data) values
      ('${U}', 'u@example.com', '2026-12-10T08:00:00Z',
       '{"first_name":"U","legal":{"agb":"2026-12-10","avv":"2026-12-10","unternehmer":"2026-12-10","source":"registrierung"}}')`)
    expect(psql(`select document || ':' || version || ':' || source || ':' || to_char(accepted_at at time zone 'UTC', 'HH24:MI')
      from legal_acceptances where user_id = '${U}' order by document`)).toBe(
      "agb:2026-12-10:registrierung:08:00\navv:2026-12-10:registrierung:08:00\nunternehmer:2026-12-10:registrierung:08:00",
    )
  })

  it("übergeht kaputte Angaben, ohne die Registrierung scheitern zu lassen", () => {
    psql(`insert into auth.users (id, email, raw_user_meta_data) values
      ('${V}', 'v@example.com', '{"legal":{"agb":"gestern","avv":42,"source":"einladung"}}')`)
    expect(psql(`select count(*) from auth.users where id = '${V}'`)).toBe("1")
    expect(psql(`select count(*) from legal_acceptances where user_id = '${V}'`)).toBe("0")
  })

  it("Nutzer bestätigt selbst, der Zeitpunkt kommt vom Server", () => {
    as(V, `insert into legal_acceptances (user_id, document, version, source, accepted_at)
      values ('${V}', 'agb', '2026-12-10', 'bestaetigung', '2020-01-01')`)
    expect(as(V, `select (accepted_at > now() - interval '1 minute')::text from legal_acceptances where user_id = '${V}'`)).toBe("true")
  })

  it("niemand kann für ein anderes Konto zustimmen oder eine Registrierung vortäuschen", () => {
    expect(fails(() => as(V, `insert into legal_acceptances (user_id, document, version, source) values ('${U}', 'avv', '2026-12-11', 'bestaetigung')`))).toMatch(/row-level security/)
    expect(fails(() => as(V, `insert into legal_acceptances (user_id, document, version, source) values ('${V}', 'avv', '2026-12-10', 'registrierung')`))).toMatch(/row-level security/)
  })

  it("Einträge lassen sich weder ändern noch löschen, und jeder sieht nur seine eigenen", () => {
    expect(fails(() => as(V, `update legal_acceptances set version = '2030-01-01' where user_id = '${V}'`))).toMatch(/permission denied/)
    expect(fails(() => as(V, `delete from legal_acceptances where user_id = '${V}'`))).toMatch(/permission denied/)
    expect(as(V, `select count(*) from legal_acceptances where user_id = '${U}'`)).toBe("0")
  })

  it("doppelte Bestätigung derselben Fassung wird abgelehnt", () => {
    expect(fails(() => as(V, `insert into legal_acceptances (user_id, document, version, source) values ('${V}', 'agb', '2026-12-10', 'bestaetigung')`))).toMatch(/legal_acceptances_uniq/)
  })
})
