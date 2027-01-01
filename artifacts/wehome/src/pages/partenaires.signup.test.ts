import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fr from "../locales/fr.json";
import en from "../locales/en.json";
import zh from "../locales/zh.json";
import { AGENCY_CONTACT_URL, CRM_SIGNUP_URL } from "../lib/pro";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("/partenaires: sign-up is open", () => {
  it("leads AGENCIES to the contact form (the CRM sign-up only offers the independent plans) and has no waiting list form any more", () => {
    const page = read("./partenaires.tsx");
    const home = read("../components/home/HowItWorks.tsx");
    expect(AGENCY_CONTACT_URL).toBe("/contact?sujet=agence");
    expect(page.match(/href=\{AGENCY_CONTACT_URL\}/g)).toHaveLength(3); // hero, sign-up section, closing
    expect(home).toContain("AGENCY_CONTACT_URL");
    expect(home).not.toContain("CRM_SIGNUP_URL");
    expect(page).not.toContain("submitPartenairesWaitlist");
    expect(page).not.toMatch(/<form/);
  });
  it("independent agents keep their link to the CRM sign-up, once, in its own sentence", () => {
    const page = read("./partenaires.tsx");
    expect(CRM_SIGNUP_URL).toMatch(/\/inscription$/);
    expect(page.match(/href=\{CRM_SIGNUP_URL\}/g)).toHaveLength(1);
    expect(read("./agents/index.tsx")).toContain("CRM_SIGNUP_URL");
    for (const loc of [fr, en, zh]) {
      expect(loc.partenaires.signup_indep).toBeTruthy();
      expect(loc.partenaires.signup_indep_cta).toBeTruthy();
    }
  });
  it("the contact form has the subject in fr, en and zh, and it is the one the link prefills", () => {
    expect(fr.contact.subject_6).toBe("Inscrire mon agence");
    expect(en.contact.subject_6).toBe("Register my agency");
    expect(zh.contact.subject_6).toContain("中介");
    expect(fr.contact.subject_7).toBe("Autre");
    expect(read("./contact.tsx")).toContain('"Inscrire mon agence",\n  "Autre",');
  });
  it("sharing listings between agencies is never presented as available today", () => {
    for (const loc of [fr, en, zh]) {
      const p = loc.partenaires as Record<string, string>;
      // the three texts that talk about it say it is not open yet
      expect(p.faq_2_a).toMatch(/pas encore|not open yet|尚未/);
      expect(p.faq_4_a).toMatch(/pas encore|not available yet|尚未/);
      expect(p.hero_subtitle).toMatch(/en construction|still being built|建设中/);
      expect((loc.how as Record<string, string>).step3_body).toMatch(
        /pas encore|not open yet|尚未/
      );
      expect(JSON.stringify(loc.partenaires)).not.toMatch(
        /annonces partagées|shared listings —|共享房源——/
      );
    }
  });
  it("no visible text says coming soon or waiting list, in fr, en or zh (page and home step 3)", () => {
    for (const loc of [fr, en, zh]) {
      const text = JSON.stringify([
        loc.partenaires,
        (loc.how as Record<string, string>).step3_body,
        (loc.how as Record<string, string>).step3_cta,
      ]);
      expect(text).not.toMatch(
        /liste d'attente|waiting list|waitlist|Bientôt disponible|Coming soon|候补|即将推出|Conditions préférentielles/i
      );
    }
  });
  it("the footer invites people to become an agent", () => {
    expect(fr.footer.become_agent).toBe("Devenir agent WeHome");
    expect(en.footer.become_agent).toBe("Become a WeHome agent");
    expect(zh.footer.become_agent).toContain("WeHome");
    expect((fr.footer as Record<string, string>).find_agent).toBeUndefined();
  });
});
