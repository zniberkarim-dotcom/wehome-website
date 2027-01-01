/**
 * Contact clicks on a listing page, privacy-safe, same rules as views.ts: a COUNT per listing, per day and per kind (WhatsApp, call, visit request)
 * in public.record_contact_click (CRM database). No cookie, no identifier, no IP, no user agent is kept; robots are ignored here and again in the database.
 * One count per listing and kind per browser SESSION: tapping the same button twice is still one contact.
 */
import { supabase } from "./supabase";

export type ContactKind = "whatsapp" | "call" | "visit";

const KEY = "wh:contacted";
const ROBOT =
  /(bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|monitor|scrape)/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const KINDS: readonly ContactKind[] = ["whatsapp", "call", "visit"];

export interface ContactEnv {
  storage: Pick<Storage, "getItem" | "setItem"> | null;
  userAgent: string;
  webdriver: boolean;
  send: (propertyId: string, kind: ContactKind) => Promise<unknown>;
}

/** True when a click was sent. Never throws: a counter must not break a listing page or stop a link. */
export async function recordContact(propertyId: string, kind: ContactKind, env: ContactEnv): Promise<boolean> {
  try {
    if (!UUID.test(propertyId) || !KINDS.includes(kind) || env.webdriver || ROBOT.test(env.userAgent)) return false;
    const mark = `${propertyId}:${kind}`;
    const seen: string[] = JSON.parse(env.storage?.getItem(KEY) ?? "[]");
    if (seen.includes(mark)) return false;
    env.storage?.setItem(KEY, JSON.stringify([...seen, mark].slice(-200)));
    await env.send(propertyId, kind);
    return true;
  } catch {
    return false;
  }
}

export function recordContactClick(propertyId: string, kind: ContactKind): Promise<boolean> {
  let storage: Storage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  return recordContact(propertyId, kind, {
    storage,
    userAgent: navigator.userAgent,
    webdriver: navigator.webdriver === true,
    send: async (id, k) => {
      await supabase.rpc("record_contact_click", { p_property_id: id, p_kind: k });
    },
  });
}
