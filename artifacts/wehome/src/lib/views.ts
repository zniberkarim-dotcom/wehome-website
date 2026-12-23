/**
 * Listing views, privacy-safe. One call per listing per browser SESSION; nothing is stored about the visitor on either side:
 * the server keeps only a daily count per listing (public.record_property_view in the CRM database), and excludes robots itself.
 * No cookie, no identifier, no IP, no user agent is kept.
 */
import { supabase } from "./supabase";

const KEY = "wh:viewed";
const ROBOT =
  /(bot|crawl|spider|slurp|headless|lighthouse|preview|facebookexternalhit|curl|wget|python|monitor|scrape)/i;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface ViewEnv {
  storage: Pick<Storage, "getItem" | "setItem"> | null;
  userAgent: string;
  webdriver: boolean;
  send: (propertyId: string) => Promise<unknown>;
}

/** True when a view was sent. Never throws: a counter must not break a listing page. */
export async function recordView(propertyId: string, env: ViewEnv): Promise<boolean> {
  try {
    if (!UUID.test(propertyId) || env.webdriver || ROBOT.test(env.userAgent)) return false;
    const seen: string[] = JSON.parse(env.storage?.getItem(KEY) ?? "[]");
    if (seen.includes(propertyId)) return false;
    env.storage?.setItem(KEY, JSON.stringify([...seen, propertyId].slice(-200)));
    await env.send(propertyId);
    return true;
  } catch {
    return false;
  }
}

export function recordPropertyView(propertyId: string): Promise<boolean> {
  let storage: Storage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  return recordView(propertyId, {
    storage,
    userAgent: navigator.userAgent,
    webdriver: navigator.webdriver === true,
    send: async (id) => {
      await supabase.rpc("record_property_view", { p_property_id: id });
    },
  });
}
