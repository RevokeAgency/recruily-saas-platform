import { execFileSync } from "node:child_process"
import { beforeAll, describe, expect, it } from "vitest"

// Outbound, Etappe 4: Migration 046 gegen eine echte Postgres-Datenbank.
// Läuft nur mit REVY_TEST_PG, etwa
//   REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/channel-adapters-db.test.ts
// Eigene Datenbank. Nie gegen Produktion richten.

const CONN = process.env.REVY_TEST_PG
const DB = "revetly_adapters_test"
const A = "aaaaaaaa-1111-4000-8000-00000000000a"
const B = "bbbbbbbb-2222-4000-8000-00000000000b"
const JOB = "10000000-0000-0000-0000-00000000000a"

function psql(sql: string): string {
  return execFileSync("psql", [`${CONN} dbname=${DB}`, "-qtA", "-v", "ON_ERROR_STOP=1", "-f", "-"], { encoding: "utf8", input: sql, stdio: ["pipe", "pipe", "pipe"] }).trim()
}
const as = (user: string, sql: string) => psql(`begin; set local role authenticated; set local request.jwt.claim.sub = '${user}';\n${sql};\ncommit;`)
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

run("Migration 046 (Postgres)", () => {
  beforeAll(() => {
    execFileSync("bash", ["tests/db/setup-db.sh", CONN!], { stdio: "pipe", env: { ...process.env, REVY_TEST_DB: DB } })
    execFileSync("psql", [`${CONN} dbname=${DB}`, "-q", "-v", "ON_ERROR_STOP=1", "-f", "tests/db/revy-seed.sql"], { stdio: "pipe" })
    psql(`update public.user_profiles set slug = 'mandant-a' where id = '${A}'; update public.jobs set public_slug = 'teamleitung' where id = '${JOB}'`)
  }, 120_000)

  it("neue Stellenfelder speichern und prüfen", () => {
    as(A, `update public.jobs set job_category = 'Logistik', seniority = 'fuehrung', education_level = 'lehre', weekly_hours_min = 38.5, weekly_hours_max = 40,
      experience_years = 3, contact_name = 'Maria Berger', contact_email = 'maria@berger.test',
      extra_locations = '[{"locality":"Leoben","postalCode":"8700","country":"AT"}]' where id = '${JOB}'`)
    expect(psql(`select seniority || '|' || weekly_hours_min from public.jobs where id = '${JOB}'`)).toBe("fuehrung|38.5")
    for (const set of [
      "seniority = 'chef'",
      "education_level = 'uni'",
      "weekly_hours_min = 40, weekly_hours_max = 20",
      "experience_years = 99",
      "contact_email = 'keine-adresse'",
      `extra_locations = '{"locality":"x"}'`,
    ]) {
      expect(fails(() => as(A, `update public.jobs set ${set} where id = '${JOB}'`)), set).toMatch(/check/)
    }
    expect(fails(() => as(A, `update public.user_profiles set company_website = 'http://unsicher.test' where id = '${A}'`))).toMatch(/check/)
    as(A, `update public.user_profiles set company_website = 'https://berger.test', company_description = 'Großhandel seit 1962.' where id = '${A}'`)
  })

  it("Anbieterdaten am Kanal schreibt nur der Server", () => {
    as(A, `insert into public.job_channels (job_id, channel) values ('${JOB}', 'stepstone')`)
    for (const set of ["external_ref = 'X-1'", "provider = 'vonq'", `provider_data = '{"a":1}'`]) {
      expect(fails(() => as(A, `update public.job_channels set ${set} where job_id = '${JOB}'`)), set).toMatch(/permission denied/)
    }
    asService(`update public.job_channels set provider = 'vonq', external_ref = 'K-42', provider_data = '{"produkt":"stepstone-30"}' where job_id = '${JOB}' and channel = 'stepstone'`)
    expect(as(A, `select provider || '|' || external_ref || '|' || (provider_data->>'produkt') from public.job_channels where channel = 'stepstone'`)).toBe("vonq|K-42|stepstone-30")
    expect(fails(() => asService(`update public.job_channels set provider_data = '[1]' where job_id = '${JOB}'`))).toMatch(/check/)
  })

  it("Konto beim Anbieter: nur lesbar, nur der eigene Arbeitsbereich", () => {
    asService(`insert into public.channel_accounts (workspace_id, provider, external_account_id) values ('${A}', 'gohiring', 'GH-1')`)
    expect(as(A, "select provider || '|' || status from public.channel_accounts")).toBe("gohiring|angefragt")
    expect(as(B, "select count(*) from public.channel_accounts")).toBe("0")
    expect(fails(() => as(A, `insert into public.channel_accounts (workspace_id, provider) values ('${A}', 'vonq')`))).toMatch(/permission denied/)
    expect(fails(() => asAnon("select * from public.channel_accounts"))).toMatch(/permission denied/)
  })

  it("öffentliche Seite: neue Felder ohne Ansprechperson, Google abschaltbar", () => {
    const rpc = () => JSON.parse(asAnon(`select public.public_job_by_slug('mandant-a', 'teamleitung')`)) as Record<string, unknown>
    const vorher = rpc()
    expect(vorher).toMatchObject({ job_category: "Logistik", seniority: "fuehrung", google_jobs_aus: false })
    expect(JSON.stringify(vorher)).not.toMatch(/Maria|maria@berger|contact/)
    as(A, `insert into public.job_channels (job_id, channel, status) values ('${JOB}', 'google_jobs', 'beendet')`)
    expect(rpc().google_jobs_aus).toBe(true)
    as(A, `update public.job_channels set status = 'aktiv' where job_id = '${JOB}' and channel = 'google_jobs'`)
    expect(rpc().google_jobs_aus).toBe(false)
  })
})
