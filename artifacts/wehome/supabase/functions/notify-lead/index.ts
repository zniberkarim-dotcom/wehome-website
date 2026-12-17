// supabase/functions/notify-lead/index.ts
//
// Alerts the team about new leads, by email (Resend) and WhatsApp (Meta Cloud
// API). Called by the database trigger `lead_created_notify` on `leads`.
//
// Who receives what is data: `lead_source_routing`, one row per source, with the
// row '*' as the default so that no source is ever silent.
//
// Callers must send `x-webhook-secret`. The value lives in the database vault as
// `notify_lead_secret` and is checked there (check_notify_lead_secret). The
// gateway additionally requires a JWT (verify_jwt stays on).
//
// Payloads:
//   { type: "INSERT", table: "leads", record }   one lead
//   { type: "SUMMARY", table: "leads", count }   many at once (import, burst)
//   { type: "STATUS", ids?: string[] }           Resend domain + delivery status
//
// Secrets (Edge Functions → Secrets):
//   RESEND_API_KEY              email
//   WHATSAPP_API_TOKEN          WhatsApp stays off until both are set
//   WHATSAPP_PHONE_NUMBER_ID
//   WHATSAPP_TEMPLATE_NAME      optional, default "nouveau_lead" (language fr)
//   SLACK_WEBHOOK_URL           optional

import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.0";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const WHATSAPP_API_TOKEN = Deno.env.get("WHATSAPP_API_TOKEN") ?? "";
const WHATSAPP_PHONE_NUMBER_ID = Deno.env.get("WHATSAPP_PHONE_NUMBER_ID") ?? "";
const WHATSAPP_TEMPLATE_NAME = Deno.env.get("WHATSAPP_TEMPLATE_NAME") || "nouveau_lead";
const SLACK_WEBHOOK_URL = Deno.env.get("SLACK_WEBHOOK_URL") ?? "";
const RESEND_API_KEY = Deno.env.get("RESEND_API_KEY") ?? "";

const FROM = "WeHome Alertes <alertes@wehome.ma>";
const CRM = "https://crm.wehome.ma/leads";

const supabase = createClient(SUPABASE_URL, SERVICE_KEY);

interface LeadRecord {
  id: string;
  name: string | null;
  phone: string | null;
  email: string | null;
  source: string | null;
  notes: string | null;
  city?: string | null;
  property_type?: string | null;
  property_reference?: string | null;
  property_interest?: string | null;
  metadata?: Record<string, unknown> | null;
}

/** One alert, already worded. */
interface Alert {
  leadId: string | null;
  source: string;
  name: string;
  phone: string;
  property: string;
  link: string;
  subject: string;
  body: string;
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

/** The database compares the header with the vault secret. Any error refuses. */
async function hasWebhookSecret(req: Request): Promise<boolean> {
  const candidate = req.headers.get("x-webhook-secret");
  if (!candidate) return false;
  const { data, error } = await supabase.rpc("check_notify_lead_secret", { candidate });
  return !error && data === true;
}

/** City and property, from whichever columns the form filled in. */
function propertyLine(lead: LeadRecord): string {
  const meta = lead.metadata ?? {};
  const parts = [
    lead.property_reference,
    lead.property_interest,
    lead.property_type || meta.type_bien,
    lead.city || meta.ville,
    meta.quartier,
    meta.superficie ? `${meta.superficie} m²` : null,
  ];
  return parts.filter(Boolean).join(" · ") || "—";
}

function leadAlert(lead: LeadRecord): Alert {
  const source = lead.source || "Source inconnue";
  const name = lead.name || "Sans nom";
  const phone = lead.phone || "—";
  const property = propertyLine(lead);
  const link = `${CRM}/${lead.id}`;
  return {
    leadId: lead.id,
    source,
    name,
    phone,
    property,
    link,
    subject: `Nouveau lead : ${source} - ${name}`,
    body: [
      `Source : ${source}`,
      `Nom : ${name}`,
      `Téléphone : ${phone}`,
      `Email : ${lead.email || "—"}`,
      `Ville / bien : ${property}`,
      `Message : ${lead.notes || "—"}`,
      ``,
      `Fiche : ${link}`,
    ].join("\n"),
  };
}

function summaryAlert(count: number): Alert {
  const what = count > 1 ? `${count} nouveaux leads` : "plusieurs nouveaux leads";
  return {
    leadId: null,
    source: "Plusieurs",
    name: what,
    phone: "—",
    property: "—",
    link: CRM,
    subject: `Nouveaux leads : ${what}`,
    body: `${what} viennent d'arriver. Ils ne sont pas envoyés un par un.\n\nVoir : ${CRM}`,
  };
}

Deno.serve(async (req) => {
  if (!(await hasWebhookSecret(req))) return json({ error: "Unauthorized" }, 401);
  try {
    const payload = await req.json();
    if (payload.type === "STATUS") return json(await resendStatus(payload.ids ?? []));
    if (payload.table !== "leads") return json({ skipped: true });

    let alert: Alert;
    if (payload.type === "INSERT") alert = leadAlert(payload.record as LeadRecord);
    else if (payload.type === "SUMMARY") alert = summaryAlert(Number(payload.count) || 0);
    else return json({ skipped: true });

    const route = await routeFor(alert.source);
    if (!route) {
      console.error("notify-lead: no route and no default route");
      return json({ notified: false }, 500);
    }

    // Each channel stands alone: one failing does not stop the others.
    if (WHATSAPP_API_TOKEN && WHATSAPP_PHONE_NUMBER_ID && route.whatsapp) {
      await attempt(alert, "whatsapp", route.whatsapp, () => sendWhatsApp(route.whatsapp!, alert));
    }
    if (SLACK_WEBHOOK_URL) {
      await attempt(alert, "slack", "slack", () => sendSlack(alert));
    }
    if (RESEND_API_KEY && route.email) {
      await attempt(alert, "email", route.email, () => sendEmail(route.email!, alert));
    }

    return json({ notified: true });
  } catch (err) {
    console.error("notify-lead error", err);
    return json({ error: String(err) }, 500);
  }
});

async function routeFor(source: string) {
  const { data } = await supabase
    .from("lead_source_routing")
    .select("source, whatsapp, email")
    .in("source", [source, "*"]);
  return data?.find((r) => r.source === source) ?? data?.find((r) => r.source === "*") ?? null;
}

/** Sends, then records the outcome. `send` returns the provider's message id. */
async function attempt(
  alert: Alert,
  channel: "whatsapp" | "slack" | "email",
  recipient: string,
  send: () => Promise<string | null>
) {
  let id: string | null = null;
  let error: string | null = null;
  try {
    id = await send();
  } catch (err) {
    error = String(err);
  }
  const { error: logError } = await supabase.from("lead_notifications_log").insert({
    lead_id: alert.leadId,
    channel,
    status: error ? "failed" : "sent",
    recipient,
    provider_id: id,
    error_message: error,
  });
  if (logError) console.error("notify-lead log error", logError.message);
}

/**
 * A business-initiated WhatsApp message must use a template approved by Meta.
 * Body variables: {{1}} source, {{2}} name, {{3}} phone, {{4}} property, {{5}} link.
 */
async function sendWhatsApp(to: string, alert: Alert): Promise<string | null> {
  // Template variables may not contain line breaks, tabs or long runs of spaces.
  const clean = (v: string) => v.replace(/\s+/g, " ").trim().slice(0, 200) || "—";
  const res = await fetch(`https://graph.facebook.com/v20.0/${WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${WHATSAPP_API_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      to: to.replace(/\D/g, ""),
      type: "template",
      template: {
        name: WHATSAPP_TEMPLATE_NAME,
        language: { code: "fr" },
        components: [
          {
            type: "body",
            parameters: [alert.source, alert.name, alert.phone, alert.property, alert.link].map(
              (v) => ({ type: "text", text: clean(v) })
            ),
          },
        ],
      },
    }),
  });
  if (!res.ok) throw new Error(`WhatsApp API ${res.status}: ${await res.text()}`);
  return (await res.json()).messages?.[0]?.id ?? null;
}

async function sendSlack(alert: Alert): Promise<string | null> {
  const res = await fetch(SLACK_WEBHOOK_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text: `${alert.subject}\n${alert.body}` }),
  });
  if (!res.ok) throw new Error(`Slack ${res.status}`);
  return null;
}

async function sendEmail(to: string, alert: Alert): Promise<string | null> {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${RESEND_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ from: FROM, to, subject: alert.subject, text: alert.body }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
  return (await res.json()).id ?? null;
}

/** Read-only check of the sending domain and of messages already sent. */
async function resendStatus(ids: string[]) {
  if (!RESEND_API_KEY) return { key: "missing" };
  const get = async (path: string) => {
    const res = await fetch(`https://api.resend.com${path}`, {
      headers: { Authorization: `Bearer ${RESEND_API_KEY}` },
    });
    return { code: res.status, data: await res.json().catch(() => null) };
  };
  const domains = await get("/domains");
  const domain = domains.data?.data?.find((d: { name: string }) => d.name === "wehome.ma");
  const messages = [];
  for (const id of ids.slice(0, 10)) {
    const m = await get(`/emails/${encodeURIComponent(id)}`);
    messages.push({ code: m.code, last_event: m.data?.last_event ?? m.data?.name ?? null });
  }
  return {
    key: "present",
    domains_code: domains.code,
    domains_error: domains.code === 200 ? null : (domains.data?.name ?? null),
    wehome_ma: domain?.status ?? null,
    messages,
  };
}
