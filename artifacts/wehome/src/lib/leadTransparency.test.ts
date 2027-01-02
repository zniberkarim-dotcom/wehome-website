import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FINANCING_LABEL,
  FINANCING_SOURCES,
  FINANCING_WORDING_VERSION,
  LEAD_TRANSPARENCY,
  shouldRecordFinancing,
} from "./leadTransparency";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("lead transparency and the financing box (CRM ADR-043)", () => {
  it("has the agreed wording, a version and the sources the database accepts", () => {
    expect(LEAD_TRANSPARENCY).toBe(
      "Vos coordonnées sont transmises à l'agent du bien et à WeHome, qui suit votre demande."
    );
    expect(FINANCING_LABEL).toBe("Je souhaite être contacté au sujet d'un financement");
    expect(FINANCING_WORDING_VERSION).toMatch(/^[a-z0-9._-]{1,40}$/);
    expect(Object.values(FINANCING_SOURCES).sort()).toEqual([
      "Website WeHome",
      "Website — Demande de visite",
      "Website — Recherche",
    ]);
  });
  it("records only a ticked box with a usable phone number", () => {
    expect(shouldRecordFinancing(true, "06 12 34 56 78")).toBe(true);
    expect(shouldRecordFinancing(false, "0612345678")).toBe(false);
    expect(shouldRecordFinancing(true, "")).toBe(false);
    expect(shouldRecordFinancing(true, "(non renseigné)")).toBe(false);
  });
  it("every box starts unticked and is recorded only after the form went through", () => {
    const bien = read("../pages/bien.tsx");
    const visit = read("../components/biens/VisitDialog.tsx");
    const contact = read("../pages/contact.tsx");
    expect(visit).toMatch(/const \[rdvFinancing, setRdvFinancing\] = useState\(false\)/);
    expect(bien).toMatch(/const \[formFinancing, setFormFinancing\] = useState\(false\)/);
    expect(contact).toMatch(/const \[financingOptIn, setFinancingOptIn\] = useState\(false\)/);
    expect(visit.indexOf("await requestVisit(")).toBeLessThan(visit.indexOf("recordFinancingConsent(rdvPhone"));
    expect(bien.indexOf("await submitLead(")).toBeLessThan(bien.indexOf("recordFinancingConsent(formPhone"));
    expect(contact.indexOf("await submitSearchNeed(")).toBeLessThan(contact.indexOf("recordFinancingConsent(phone"));
  });
  it("both listing forms say who receives the details", () => {
    const count = (p: string) => (read(p).match(/<LeadFormNotice/g) ?? []).length;
    expect(count("../pages/bien.tsx") + count("../components/biens/VisitDialog.tsx")).toBe(2);
  });
});
