import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import fr from "@/locales/fr.json";
import en from "@/locales/en.json";
import zh from "@/locales/zh.json";

const page = readFileSync("src/pages/network.tsx", "utf8");
const locales = { fr: fr.network, en: en.network, zh: zh.network } as Record<
  string,
  Record<string, unknown>
>;

describe("/network page", () => {
  it("the hero button scrolls to the form and does not leave the page", () => {
    const hero = page.slice(
      page.indexOf('{t("network.hero_cta")}') - 600,
      page.indexOf('{t("network.hero_cta")}')
    );
    expect(hero).toContain("onClick={scrollToForm}");
    expect(page).not.toMatch(/\/publier|href=|navigate\(|useLocation/);
    expect(page).toContain('id="network-form"');
    expect(page).toContain("ref={formRef}");
  });
  it("reads tiers and prices from the config, not from the page", () => {
    expect(page).toContain("NETWORK_TIERS");
    expect(page).not.toMatch(/\b149\b|\b299\b/);
  });
  it("all three languages have the same keys", () => {
    const keys = (o: Record<string, unknown>) => Object.keys(o).sort();
    expect(keys(locales.en)).toEqual(keys(locales.fr));
    expect(keys(locales.zh)).toEqual(keys(locales.fr));
  });
  it("the removed claims and conditions are gone in every language", () => {
    for (const [lang, n] of Object.entries(locales)) {
      const all = JSON.stringify(n);
      for (const gone of [
        "Leads exclusifs",
        "Support dédié",
        "Co-marketing",
        "Accompagnement transactions",
        "transactions / an",
        "Exclusive leads",
        "Dedicated WeHome support",
        "social media co-marketing",
        "tier_condition",
        "Condition",
      ]) {
        expect(all, `${lang}: ${gone}`).not.toContain(gone);
      }
      expect(all, `${lang}: Casablanca`).not.toContain("Casablanca");
    }
  });
  it("the hero copy is the agreed sentence and 'gratuit' belongs to the Network tier only", () => {
    expect(fr.network.hero_subtitle_part1).toBe(
      "Rejoignez les agents et conseillers immobiliers partenaires de WeHome : un CRM professionnel gratuit, votre fiche sur wehome.ma et l'accès au réseau."
    );
    expect(fr.network.adv3_title).toBe("Le réseau WeHome");
    expect(fr.network.tier1_perks).toEqual([
      "CRM en mode simple",
      "Fiche agent sur wehome.ma",
      "Annonces sur wehome.ma et dans le réseau WeHome",
    ]);
    expect(
      JSON.stringify(fr.network.tier2_perks) + JSON.stringify(fr.network.tier3_perks)
    ).not.toMatch(/gratuit/i);
    expect(fr.network.price_free).toBe("Gratuit");
    expect(fr.network.tier2_perks).toContain("Annonces mises en avant");
    // Neither exists in the CRM yet: shown, but marked as coming. The AI agent (Pro) stays as it is.
    expect(fr.network.tier3_perks).toContain("Badge agent vérifié (bientôt)");
    expect(fr.network.tier3_perks).toContain("Priorité sur les demandes reçues par WeHome (bientôt)");
    expect(en.network.tier3_perks).toContain("Verified agent badge (coming soon)");
    expect(zh.network.tier3_perks).toContain("认证经纪人徽章（即将推出）");
    expect(fr.network.tier2_perks).toContain("L'agent IA qui trouve des biens pour vos acheteurs");
  });
  it("the form no longer has hard-coded zone chips and offers the plan select", () => {
    expect(page).not.toMatch(/Maarif|Ain Diab|Hay Riad/);
    expect(page).toContain("ZonePicker");
    expect(page).toContain("plan_wanted");
  });
});

describe("founders offer", () => {
  const body = (l: Record<string, unknown>) => String(l.founders_body);
  it("is worded as agreed, in the three languages, never 'à vie' and with no counter", () => {
    expect(fr.network.founders_title).toBe("Membres fondateurs");
    expect(body(fr.network)).toBe(
      "-{{discount}}% tant que votre abonnement reste actif, pour les {{limit}} premiers membres. En échange : {{min}} annonces actives minimum et vos retours pendant {{months}} mois."
    );
    for (const l of [fr.network, en.network, zh.network] as Record<string, unknown>[]) {
      expect(JSON.stringify(l)).not.toMatch(/à vie|for life|lifetime|终身/i);
      expect(body(l)).toContain("{{limit}}");
    }
    expect(page).not.toMatch(/restantes|remaining|compteur|\bcounter\b/i);
  });
  it("reads every number from the config and strikes the regular price through", () => {
    expect(page).toContain("FOUNDERS_OFFER");
    expect(page).toContain("line-through");
    expect(page).not.toMatch(/founders_limit:\s*\d/);
  });
});
