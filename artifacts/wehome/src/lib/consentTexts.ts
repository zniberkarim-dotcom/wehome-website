/**
 * The consent and transparency sentences, in the three languages of the site. FRENCH IS THE REFERENCE: the English and Chinese lines are
 * translations of the French ones, which stay in leadTransparency.ts and buyerAlertConsent.ts (and in the CRM). Each consent is stored with
 * the wording VERSION and the LANGUAGE the person saw, so the exact sentence can always be found again (version + language).
 * Change a sentence in any language => bump the version in the file that owns it, for all three languages (the test below keeps the three in step).
 */
import { useTranslation } from "react-i18next";
import { BUYER_ALERT_CONFIRM_NOTE, BUYER_ALERT_LABEL } from "./buyerAlertConsent";
import { FINANCING_LABEL, LEAD_TRANSPARENCY, LEAD_TRANSPARENCY_WEHOME_ONLY } from "./leadTransparency";

export type ConsentLang = "fr" | "en" | "zh";
export type ConsentKey = "transparency_listing" | "transparency_wehome" | "financing" | "alert_label" | "alert_confirm";

export const CONSENT_TEXTS: Record<ConsentLang, Record<ConsentKey, string>> = {
  fr: {
    transparency_listing: LEAD_TRANSPARENCY,
    transparency_wehome: LEAD_TRANSPARENCY_WEHOME_ONLY,
    financing: FINANCING_LABEL,
    alert_label: BUYER_ALERT_LABEL,
    alert_confirm: BUYER_ALERT_CONFIRM_NOTE,
  },
  en: {
    transparency_listing: "Your details are passed on to the listing's agent and to WeHome, who follows up your request.",
    transparency_wehome: "Your details are passed on to WeHome, who follows up your request.",
    financing: "I would like to be contacted about financing",
    alert_label: "Receive by e-mail the new listings that match my search",
    alert_confirm:
      "A confirmation e-mail will be sent to you: you will only receive these alerts after clicking the link it contains.",
  },
  zh: {
    transparency_listing: "您的联系方式将转交给该房源的经纪人和 WeHome，WeHome 会跟进您的请求。",
    transparency_wehome: "您的联系方式将转交给 WeHome，WeHome 会跟进您的请求。",
    financing: "我希望就融资事宜被联系",
    alert_label: "通过电子邮件接收符合我搜索条件的新房源",
    alert_confirm: "我们将向您发送一封确认邮件：只有点击邮件中的链接后，您才会收到这些提醒。",
  },
};

/** "zh-CN", "en-GB", "fr" … → one of the three languages we have a wording for (French when unknown). */
export function consentLang(language: string | undefined | null): ConsentLang {
  const l = (language ?? "").toLowerCase();
  if (l.startsWith("zh")) return "zh";
  if (l.startsWith("en")) return "en";
  return "fr";
}

/** The sentences in the language the visitor reads the page in, and that language (send it with the consent so it is stored). */
export function useConsentTexts(): { lang: ConsentLang; text: Record<ConsentKey, string> } {
  const { i18n } = useTranslation();
  const lang = consentLang(i18n.language);
  return { lang, text: CONSENT_TEXTS[lang] };
}
