import { execFileSync } from "node:child_process"
import { beforeAll, describe, expect, it } from "vitest"

import { kanalZumToken, parseQuelleFeld, quelleFeld } from "@/lib/jobs/attribution"
import { auswerten, type BewerbungRow, type KanalRow } from "@/lib/jobs/channels/analytics"

// Outbound, Etappe 3: Migration 045 gegen eine echte Postgres-Datenbank.
// Abnahme 5 (Quelltoken landet auf job_candidates) und 6 (Auswertung) mit
// echten Zeilen und RLS. Läuft nur mit REVY_TEST_PG, etwa
//   REVY_TEST_PG="host=/home/pgtest port=55432 user=postgres" pnpm vitest run tests/job-channels-db.test.ts
// Eigene Datenbank. Nie gegen Produktion richten.

const CONN = process.env.REVY_TEST_PG
const DB = "revetly_channels_test"
const A = "aaaaaaaa-1111-4000-8000-00000000000a"
const B = "bbbbbbbb-2222-4000-8000-00000000000b"
const TEAM_A = "cccccccc-3333-4000-8000-0000000000a2"
const JOB_A_TEAM = "10000000-0000-0000-0000-00000000000a"
const JOB_A_PRIVAT = "10000000-0000-0000-0000-0000000000ac"
const JOB_B = "10000000-0000-0000-0000-00000000000b"
const TESTSTELLE = "10000000-0000-0000-0000-0000000000f1"

function psql(sql: string): string {
  return execFileSync("psql", [`${CONN} dbname=${DB}`, "-qtA", "-v", "ON_ERROR_STOP=1", "-f", "-"], { encoding: "utf8", input: sql, stdio: ["pipe", "pipe", "pipe"] }).trim()
}
const as = (user: string, sql: string) => psql(`begin; set local role authenticated; set local request.jwt.claim.sub = '${user}';\n${sql};\ncommit;`)
const asService = (sql: string) => psql(`begin; set local role service_role;\n${sql};\ncommit;`)
function fails(fn: () => unknown): string {
  try {
    fn()
  } catch (e) {
    return String((e as { stderr?: string }).stderr || e)
  }
  throw new Error("Abfrage hätte scheitern müssen")
}
const lit = (v: unknown) => (v == null ? "null" : `'${String(v).replace(/'/g, "''")}'`)

/** Genug Supabase-Abfrage für kanalZumToken, ausgeführt als service_role wie in /api/public/apply. */
function serviceDb() {
  return {
    from(table: string) {
      const eqs: Array<[string, unknown]> = []
      let cols = "*"
      const q = {
        select(c: string) {
          cols = c
          return q
        },
        eq(c: string, v: unknown) {
          eqs.push([c, v])
          return q
        },
        async maybeSingle() {
          const where = eqs.map(([c, v]) => `${c} = ${lit(v)}`).join(" and ")
          const out = asService(`select coalesce(json_agg(t), '[]') from (select ${cols} from public.${table} where ${where} limit 1) t`)
          return { data: (JSON.parse(out) as unknown[])[0] ?? null, error: null }
        },
      }
      return q
    },
  }
}

/** Bewerbung wie die Route: Kandidat und Verknüpfung als service_role, dann die Herkunft. */
async function bewerben(jobId: string, k: string | null, score: number | null, status = "scored", extra = ""): Promise<string> {
  const feld = parseQuelleFeld(quelleFeld(k, null))
  const cand = asService(`insert into public.candidates (user_id, full_name) values ('${A}', 'Test') returning id`)
  const link = asService(`insert into public.job_candidates (job_id, candidate_id, user_id, status, match_score${extra ? ", invited_at" : ""}) values ('${jobId}', '${cand}', '${A}', '${status}', ${score ?? "null"}${extra ? `, ${extra}` : ""}) returning id`)
  asService(`update public.job_candidates set source = 'public_page' where id = '${link}'`)
  const kanal = await kanalZumToken(serviceDb(), jobId, feld.token)
  if (kanal) asService(`update public.job_candidates set source_token = ${lit(kanal.source_token)}, source_channel = ${lit(kanal.source_channel)} where id = '${link}'`)
  return link
}

const run = CONN ? describe : describe.skip

run("Migration 045 (Postgres)", () => {
  const token: Record<string, string> = {}

  beforeAll(() => {
    execFileSync("bash", ["tests/db/setup-db.sh", CONN!], { stdio: "pipe", env: { ...process.env, REVY_TEST_DB: DB } })
    execFileSync("psql", [`${CONN} dbname=${DB}`, "-q", "-v", "ON_ERROR_STOP=1", "-f", "tests/db/revy-seed.sql"], { stdio: "pipe" })
    asService(`insert into public.jobs (id, user_id, created_by, title, company, location, visibility, is_active)
      values ('${TESTSTELLE}', '${A}', '${A}', 'Teststelle Kanäle (m/w/d)', 'A GmbH', 'Graz', 'team', true)`)
    for (const ch of ["linkedin", "karriere_at", "feed"]) {
      token[ch] = as(A, `insert into public.job_channels (job_id, channel) values ('${TESTSTELLE}', '${ch}') returning token`)
    }
    token.fremd = as(B, `insert into public.job_channels (job_id, channel) values ('${JOB_B}', 'linkedin') returning token`)
  }, 120_000)

  describe("Kanäle und RLS", () => {
    it("Token zufällig im festen Format, Arbeitsbereich aus der Stelle", () => {
      for (const t of Object.values(token)) expect(t).toMatch(/^[a-z0-9]{12}$/)
      expect(new Set(Object.values(token)).size).toBe(4)
      // Auch wer eine fremde user_id mitschickt, landet im Arbeitsbereich der Stelle.
      as(A, `insert into public.job_channels (job_id, channel, user_id) values ('${JOB_A_TEAM}', 'xing', '${B}')`)
      expect(psql(`select user_id from public.job_channels where job_id = '${JOB_A_TEAM}' and channel = 'xing'`)).toBe(A)
    })

    it("fremder Arbeitsbereich sieht und ändert nichts", () => {
      expect(as(B, `select count(*) from public.job_channels where job_id = '${TESTSTELLE}'`)).toBe("0")
      expect(fails(() => as(B, `insert into public.job_channels (job_id, channel) values ('${TESTSTELLE}', 'xing')`))).toMatch(/row-level security|Stelle/)
      expect(as(B, `update public.job_channels set status = 'beendet' where job_id = '${TESTSTELLE}' returning id`)).toBe("")
    })

    it("Teammitglied: sichtbare Stelle ja, private Stelle nein", () => {
      expect(as(TEAM_A, `select count(*) from public.job_channels where job_id = '${TESTSTELLE}'`)).toBe("3")
      expect(fails(() => as(TEAM_A, `insert into public.job_channels (job_id, channel) values ('${JOB_A_PRIVAT}', 'xing')`))).toMatch(/row-level security/)
    })

    it("Token unveränderlich, Kanal nicht löschbar, Ende wird gesetzt", () => {
      expect(fails(() => as(A, `update public.job_channels set token = 'zzzzzzzzzzzz' where job_id = '${TESTSTELLE}'`))).toMatch(/permission denied/)
      expect(fails(() => as(A, `delete from public.job_channels where job_id = '${TESTSTELLE}'`))).toMatch(/permission denied/)
      as(A, `update public.job_channels set status = 'beendet' where job_id = '${JOB_A_TEAM}' and channel = 'xing'`)
      expect(psql(`select ended_at is not null from public.job_channels where job_id = '${JOB_A_TEAM}' and channel = 'xing'`)).toBe("t")
      expect(fails(() => as(A, `insert into public.job_channels (job_id, channel) values ('${TESTSTELLE}', 'linkedin')`))).toMatch(/duplicate key/)
    })

    it("Schwelle: nur 1 bis 100, nur im eigenen Profil", () => {
      as(A, `update public.user_profiles set channel_threshold = 70 where id = '${A}'`)
      expect(fails(() => as(A, `update public.user_profiles set channel_threshold = 101 where id = '${A}'`))).toMatch(/check/)
      expect(as(TEAM_A, `update public.user_profiles set channel_threshold = 10 where id = '${A}' returning id`)).toBe("")
    })
  })

  describe("Abnahme 5: Bewerbung über eine Kanal-URL", () => {
    it("landet mit korrektem Quelltoken in job_candidates", async () => {
      const id = await bewerben(TESTSTELLE, token.linkedin, 55)
      expect(psql(`select source_token || '|' || source_channel || '|' || source from public.job_candidates where id = '${id}'`)).toBe(`${token.linkedin}|linkedin|public_page`)
    })

    it("Token einer fremden Stelle wird verworfen, im Code und in der Datenbank", async () => {
      const id = await bewerben(TESTSTELLE, token.fremd, 50)
      expect(psql(`select coalesce(source_token, 'leer') from public.job_candidates where id = '${id}'`)).toBe("leer")
      // Auch direkt in die Datenbank geschrieben, bleibt er nicht stehen.
      asService(`update public.job_candidates set source_token = '${token.fremd}' where id = '${id}'`)
      expect(psql(`select coalesce(source_token, 'leer') from public.job_candidates where id = '${id}'`)).toBe("leer")
      // Ungültiges Format: verworfen, die Bewerbung bleibt.
      asService(`update public.job_candidates set source_token = 'BÖSE' where id = '${id}'`)
      expect(psql(`select coalesce(source_token, 'leer') from public.job_candidates where id = '${id}'`)).toBe("leer")
    })
  })

  describe("Abnahme 6: Auswertung mit drei Kanälen", () => {
    it("liefert plausible Zahlen aus echten Zeilen, nur für den eigenen Arbeitsbereich", async () => {
      for (const s of [30, 40, 44, 48, 52, 58]) await bewerben(TESTSTELLE, token.linkedin, s)
      await bewerben(TESTSTELLE, token.karriere_at, 86, "hired")
      await bewerben(TESTSTELLE, token.karriere_at, 81, "interviewed")
      await bewerben(TESTSTELLE, token.karriere_at, 74, "rejected", "now()")
      await bewerben(TESTSTELLE, token.karriere_at, 61)
      await bewerben(TESTSTELLE, null, 66)

      const lade = (user: string) => {
        const kanaele = JSON.parse(as(user, `select coalesce(json_agg(t), '[]') from (select id, job_id, channel, label, token, status, published_at, ended_at, cost_cents, currency from public.job_channels where job_id = '${TESTSTELLE}') t`)) as KanalRow[]
        const bew = JSON.parse(as(user, `select coalesce(json_agg(t), '[]') from (select job_id, source, source_channel, source_token, match_score::float as match_score, status, invited_at, interview_score from public.job_candidates where job_id = '${TESTSTELLE}') t`)) as BewerbungRow[]
        return auswerten(bew, kanaele, { ebene: "stelle", schwelle: 70 })
      }

      const a = lade(A)
      // Die zwei Bewerbungen aus Abnahme 5 (55, 50) sind auch dabei: 55 über LinkedIn, 50 ohne Kanal.
      expect(a.saetze).toEqual([
        "LinkedIn: 7 Bewerbungen, Durchschnitt 47 %, keine mit mindestens 70 %.",
        "karriere.at: 4 Bewerbungen, Durchschnitt 76 %, drei mit mindestens 70 %, drei in Runde 2, eine Einstellung.",
        "Stellen-Feed: noch keine Bewerbung.",
        "Direkt oder unbekannt: 2 Bewerbungen, Durchschnitt 58 %, keine mit mindestens 70 %.",
      ])
      expect(a.gesamt.bewerbungen).toBe(13)
      expect(lade(B).kanaele).toEqual([])
    })
  })
})
