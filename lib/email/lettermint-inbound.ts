import type { InboundAttachment, InboundEmail } from "./types"

// ─────────────────────────────────────────────────────────────────────────────
// Lettermint als Empfangsdienst für Bewerbungen per Mail (seit 29.11.2026).
//
// Nach der Lettermint-Doku (lettermint.co/docs/platform/inbound-mail,
// gelesen 29.11.2026):
//   - Ereignis "message.inbound", signiert wie jeder Lettermint-Webhook
//     (lib/email/lettermint-webhook.ts).
//   - Eine eigene Domain mit Wildcard "*.revetly.ai" nimmt Mail an jede
//     Adresse jeder Subdomain an. MX: lettermint.mx.
//   - data.recipient ist der Empfänger aus dem SMTP-Umschlag; die Doku
//     empfiehlt ihn fürs Zuordnen. data.to ist der Kopf der Mail.
//   - Anhänge kommen je nach Einstellung der Route als Base64 (content) oder
//     als signierte Adresse (url). Spam landet in Quarantäne und kommt gar
//     nicht erst an.
// Felder werden defensiv gelesen: Ein fehlendes Feld ergibt null, keinen
// Absturz.
// ─────────────────────────────────────────────────────────────────────────────

type Obj = Record<string, unknown>

const str = (v: unknown): string | null => (typeof v === "string" && v.trim() ? v.trim() : null)
const obj = (v: unknown): Obj => (v && typeof v === "object" && !Array.isArray(v) ? (v as Obj) : {})

function address(v: unknown): string {
  if (typeof v === "string") return v.trim()
  return str(obj(v).email) ?? ""
}

/** Ergebnis von SPF, DKIM, DMARC als kurzer Text, egal ob als Text oder Objekt geliefert. */
function authValue(v: unknown): string | null {
  if (typeof v === "string") return v
  const o = obj(v)
  return str(o.result) ?? str(o.status) ?? null
}

/** Die Doku nennt ein optionales Feld malware ohne Aufbau. Vorsichtig gelesen: Jeder Hinweis auf einen Fund zählt. */
function malwareFound(v: unknown): boolean {
  if (!v) return false
  if (Array.isArray(v)) return v.length > 0
  const o = obj(v)
  return o.detected === true || o.infected === true || o.found === true || (Array.isArray(o.signatures) && o.signatures.length > 0)
}

export function isLettermintInbound(raw: unknown): boolean {
  return obj(raw).event === "message.inbound"
}

export function parseLettermintInbound(raw: unknown): InboundEmail {
  const data = obj(obj(raw).data)
  const toList = Array.isArray(data.to) ? (data.to as unknown[]).map(address).filter(Boolean) : []
  const recipient = str(data.recipient) ?? toList[0] ?? ""
  const infected = malwareFound(data.malware)
  const attachments: InboundAttachment[] = (Array.isArray(data.attachments) ? (data.attachments as unknown[]) : []).map((a) => {
    const x = obj(a)
    return {
      filename: str(x.filename),
      mimeType: str(x.content_type),
      size: typeof x.size === "number" ? x.size : null,
      contentBase64: str(x.content),
      downloadUrl: str(x.url),
      virusScan: infected ? "infected" : "unscanned",
    }
  })
  const body = obj(data.body)
  const auth = obj(data.authentication_results)
  return {
    from: address(data.from),
    to: recipient,
    recipients: [...new Set([recipient, ...toList].filter(Boolean))],
    subject: str(data.subject),
    text: typeof body.text === "string" ? body.text : null,
    html: typeof body.html === "string" ? body.html : null,
    attachments,
    auth: { spf: authValue(auth.spf), dkim: authValue(auth.dkim), dmarc: authValue(auth.dmarc) },
  }
}

/**
 * Gespeicherte Mail wieder einlesen (manuelles Zuordnen): Lettermint oder
 * EmailConnect, erkannt am Aufbau des gespeicherten Webhooks.
 */
export async function parseStoredInbound(raw: unknown): Promise<InboundEmail> {
  if (isLettermintInbound(raw)) return parseLettermintInbound(raw)
  const { parseEmailConnectPayload } = await import("./emailconnect")
  return parseEmailConnectPayload(obj(raw))
}
