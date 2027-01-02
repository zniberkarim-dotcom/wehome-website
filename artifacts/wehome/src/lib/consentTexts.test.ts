import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONSENT_TEXTS, consentLang, type ConsentKey } from "./consentTexts";
import { BUYER_ALERT_CONFIRM_NOTE, BUYER_ALERT_LABEL } from "./buyerAlertConsent";
import { FINANCING_LABEL, LEAD_TRANSPARENCY, LEAD_TRANSPARENCY_WEHOME_ONLY } from "./leadTransparency";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");
const KEYS: ConsentKey[] = ["transparency_listing", "transparency_wehome", "financing", "alert_label", "alert_confirm"];

describe("consent and transparency texts in fr, en and zh", () => {
  it("French is the reference: it is exactly the sentences the CRM and the tests know", () => {
    expect(CONSENT_TEXTS.fr).toEqual({
      transparency_listing: LEAD_TRANSPARENCY,
      transparency_wehome: LEAD_TRANSPARENCY_WEHOME_ONLY,
      financing: FINANCING_LABEL,
      alert_label: BUYER_ALERT_LABEL,
      alert_confirm: BUYER_ALERT_CONFIRM_NOTE,
    });
  });
  it("English and Chinese have every sentence, translated (not the French copied)", () => {
    for (const lang of ["en", "zh"] as const) {
      for (const k of KEYS) {
        expect(CONSENT_TEXTS[lang][k].trim().length, `${lang}.${k}`).toBeGreaterThan(10);
        expect(CONSENT_TEXTS[lang][k], `${lang}.${k}`).not.toBe(CONSENT_TEXTS.fr[k]);
      }
    }
    expect(CONSENT_TEXTS.zh.transparency_listing).toMatch(/[一-鿿]/);
    expect(CONSENT_TEXTS.en.transparency_listing).toMatch(/WeHome/);
  });
  it("keeps what the wording promises: who gets the details, a confirmation e-mail, the box never ticked", () => {
    expect(CONSENT_TEXTS.en.transparency_listing).toMatch(/agent/i);
    expect(CONSENT_TEXTS.en.transparency_wehome).not.toMatch(/agent/i);
    expect(CONSENT_TEXTS.en.alert_confirm).toMatch(/confirmation/i);
    expect(CONSENT_TEXTS.zh.alert_confirm).toContain("确认");
  });
  it("maps any browser language to one of the three (French when unknown)", () => {
    expect(consentLang("zh-CN")).toBe("zh");
    expect(consentLang("en-GB")).toBe("en");
    expect(consentLang("fr")).toBe("fr");
    expect(consentLang("ar")).toBe("fr");
    expect(consentLang(undefined)).toBe("fr");
  });
  it("the language shown is the language stored: every consent call sends it", () => {
    const bien = read("../pages/bien.tsx");
    const visit = read("../components/biens/VisitDialog.tsx");
    const contact = read("../pages/contact.tsx");
    for (const src of [bien, visit, contact]) {
      for (const m of src.match(/record(BuyerAlert|Financing)Consent\([^)]*\)/g) ?? []) expect(m).toContain("consent.lang");
    }
    const data = read("./data.ts");
    expect(data).toContain("p_lang: lang");
  });
});
