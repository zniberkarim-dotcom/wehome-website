import { describe, expect, it } from "vitest";
import {
  BUYER_ALERT_LABEL,
  BUYER_ALERT_SOURCES,
  BUYER_ALERT_WORDING_VERSION,
  shouldRecordConsent,
} from "./buyerAlertConsent";
import { readFileSync } from "node:fs";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("buyer alert consent", () => {
  it("records only a ticked box with an address", () => {
    expect(shouldRecordConsent(true, "a@b.ma")).toBe(true);
    expect(shouldRecordConsent(false, "a@b.ma")).toBe(false);
    expect(shouldRecordConsent(true, "")).toBe(false);
    expect(shouldRecordConsent(true, undefined)).toBe(false);
    expect(shouldRecordConsent(true, "pas un email")).toBe(false);
  });
  it("has the agreed wording, a version and the two sources", () => {
    expect(BUYER_ALERT_LABEL).toBe(
      "Recevoir par e-mail les nouveaux biens qui correspondent à ma recherche"
    );
    expect(BUYER_ALERT_WORDING_VERSION).toMatch(/^[a-z0-9._-]{1,40}$/);
    expect(Object.values(BUYER_ALERT_SOURCES)).toEqual([
      "Website — Recherche",
      "Website — Demande de visite",
    ]);
  });
  it("both forms start unticked and record the consent only after the form succeeded", () => {
    const contact = read("../pages/contact.tsx");
    const bien = read("../components/biens/VisitDialog.tsx"); // the visit window
    expect(contact).toContain("useState(false)");
    expect(contact).toMatch(/const \[alertsOptIn, setAlertsOptIn\] = useState\(false\)/);
    expect(bien).toMatch(/const \[rdvAlertsOptIn, setRdvAlertsOptIn\] = useState\(false\)/);
    expect(contact.indexOf("await submitSearchNeed(")).toBeLessThan(
      contact.indexOf("recordBuyerAlertConsent(")
    );
    expect(bien.indexOf("await requestVisit(")).toBeLessThan(
      bien.indexOf("recordBuyerAlertConsent(")
    );
    expect(contact).not.toMatch(/useState\(true\)[^;]*[Oo]ptIn/);
  });
});
