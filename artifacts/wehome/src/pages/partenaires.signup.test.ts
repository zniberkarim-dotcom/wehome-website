import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fr from "../locales/fr.json";
import en from "../locales/en.json";
import zh from "../locales/zh.json";
import { CRM_SIGNUP_URL } from "../lib/pro";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("/partenaires: sign-up is open", () => {
  it("leads agencies to the CRM sign-up and has no waiting list form any more", () => {
    const page = read("./partenaires.tsx");
    expect(CRM_SIGNUP_URL).toMatch(/\/inscription$/);
    expect(page).toContain("href={CRM_SIGNUP_URL}");
    expect(page).not.toContain("submitPartenairesWaitlist");
    expect(page).not.toMatch(/<form/);
    expect(read("../components/home/HowItWorks.tsx")).toContain("CRM_SIGNUP_URL");
  });
  it("no visible text says coming soon or waiting list, in fr, en or zh (page and home step 3)", () => {
    for (const loc of [fr, en, zh]) {
      const text = JSON.stringify([loc.partenaires, (loc.how as Record<string, string>).step3_body, (loc.how as Record<string, string>).step3_cta]);
      expect(text).not.toMatch(/liste d'attente|waiting list|waitlist|Bientôt disponible|Coming soon|候补|即将推出|Conditions préférentielles/i);
    }
  });
  it("the footer invites people to become an agent", () => {
    expect(fr.footer.become_agent).toBe("Devenir agent WeHome");
    expect(en.footer.become_agent).toBe("Become a WeHome agent");
    expect(zh.footer.become_agent).toContain("WeHome");
    expect((fr.footer as Record<string, string>).find_agent).toBeUndefined();
  });
});
