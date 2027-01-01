import { useState } from "react";
import { useTranslation } from "react-i18next";
import { SuccessAnchor } from "@/components/SuccessAnchor";
import { useFieldControl } from "@/components/forms/fieldId";
import { motion } from "framer-motion";
import {
  Mail,
  Phone,
  MapPin,
  Send,
  Loader2,
  CheckCircle2,
  MessageCircle,
  AlertCircle,
  Clock,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { recordBuyerAlertConsent, recordFinancingConsent, submitLead, submitSearchNeed } from "@/lib/data";
import { LeadFormNotice } from "@/components/forms/LeadFormNotice";
import { useConsentTexts } from "@/lib/consentTexts";
import {
  FINANCING_SOURCES,
  shouldRecordFinancing,
} from "@/lib/leadTransparency";
import {
  BUYER_ALERT_SOURCES,
  shouldRecordConsent,
} from "@/lib/buyerAlertConsent";
import { formLimitMessage, isFormLimitError } from "@/lib/formLimit";
import { PlaceSearch } from "@/components/geo/PlaceSearch";
import { EMPTY_PLACE, flagFreePlaces, type PlaceValue } from "@/lib/geo";
import { prefillSubject, usePrefillPlace } from "@/lib/contactPrefill";

const whatsappContact = `https://wa.me/212653535156?text=${encodeURIComponent(
  "Bonjour WeHome,\n\nJ'aimerais avoir plus d'informations.\n\nMerci !"
)}`;

const SUBJECTS = [
  "Question générale",
  "Acheter un bien",
  "Louer un bien",
  "Vendre / publier mon bien",
  "Devenir agent partenaire",
  "Presse / partenariat",
  "Inscrire mon agence",
  "Autre",
] as const;

/** "1 500 000", "2,5", "" → number or null. Never negative. */
function toNum(v: string): number | null {
  const n = Number(v.replace(/\s/g, "").replace(",", "."));
  return v.trim() !== "" && Number.isFinite(n) && n >= 0 ? n : null;
}

export default function ContactPage() {
  const { t } = useTranslation();
  const consent = useConsentTexts();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState<(typeof SUBJECTS)[number]>(
    () => prefillSubject(window.location.search) ?? "Question générale"
  );
  const [message, setMessage] = useState("");
  const [place, setPlace] = useState<PlaceValue>(EMPTY_PLACE);
  usePrefillPlace(setPlace);
  // Structured search (only for "Acheter un bien" / "Louer un bien").
  const [bedMin, setBedMin] = useState("");
  const [bedMax, setBedMax] = useState("");
  const [budMin, setBudMin] = useState("");
  const [budMax, setBudMax] = useState("");
  const [surfMin, setSurfMin] = useState("");
  const searchKind =
    subject === "Acheter un bien" ? "achat" : subject === "Louer un bien" ? "location" : null;
  // Opt-in to buyer alerts: unticked by default, only offered on the search form.
  const [alertsOptIn, setAlertsOptIn] = useState(false);
  // Separate, never pre-ticked: "contacted about financing" (CRM ADR-043). Offered on the search form only.
  const [financingOptIn, setFinancingOptIn] = useState(false);
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    if (!name.trim() || !email.trim() || !message.trim()) {
      setError(t("contact.merci_de_completer_tous"));
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email)) {
      setError("Adresse email invalide.");
      return;
    }
    setLoading(true);
    const placeText = place.place?.label ?? place.text.trim();
    try {
      const fullMessage =
        `[${subject}]` + (placeText ? `\nLieu : ${placeText}` : "") + `\n\n${message.trim()}`;
      const phoneDigits = phone.replace(/\D/g, "");
      if (searchKind && phoneDigits.length >= 8 && phoneDigits.length <= 15) {
        const p = place.place;
        await submitSearchNeed({
          name: name.trim(),
          phone: phone.trim(),
          email: email.trim(),
          kind: searchKind,
          city_slug: p ? (p.type === "quartier" ? (p.city?.slug ?? null) : p.slug) : null,
          quartier_name: p ? (p.type === "quartier" ? p.name : null) : place.text.trim() || null,
          bedrooms_min: toNum(bedMin),
          bedrooms_max: toNum(bedMax),
          budget_min: toNum(budMin),
          budget_max: toNum(budMax),
          surface_min: toNum(surfMin),
          message: fullMessage,
        });
        if (shouldRecordConsent(alertsOptIn, email))
          await recordBuyerAlertConsent(email, BUYER_ALERT_SOURCES.search, consent.lang);
        if (shouldRecordFinancing(financingOptIn, phone))
          await recordFinancingConsent(phone, FINANCING_SOURCES.search, consent.lang);
      } else {
        await submitLead({
          name: name.trim(),
          phone: phone.trim() || "(non renseigné)",
          email: email.trim(),
          message: fullMessage,
        });
      }
      flagFreePlaces("contact", [{ field: "quartier", value: place }]);
      setSuccess(true);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      setError(
        isFormLimitError(err)
          ? formLimitMessage()
          : err instanceof Error
          ? `Erreur : ${err.message}`
          : t("contact.impossible_d_envoyer_votre")
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar theme={success ? "light" : "dark"} />

      {/* Hero */}
      {!success && (
        <section className="relative pt-32 pb-12 md:pt-40 md:pb-16 bg-gradient-to-br from-primary via-primary to-primary/80 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_20%_30%,white_0%,transparent_50%),radial-gradient(circle_at_80%_70%,white_0%,transparent_50%)]" />
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <h1 className="text-4xl md:text-6xl font-display font-bold leading-tight">
              {t("contact.parlons_de_votre_projet")}
            </h1>
            <p className="text-lg md:text-xl mt-5 opacity-95 leading-relaxed max-w-2xl mx-auto">
              {t("contact.une_question_un_projet")}
            </p>
          </div>
        </section>
      )}

      <section className={`flex-1 py-12 md:py-16 ${success ? "!pt-28" : ""}`}>
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid lg:grid-cols-5 gap-8">
            {/* Form */}
            <div className="lg:col-span-3 bg-card border border-border rounded-3xl p-6 md:p-10 shadow-sm">
              {success ? (
                <SuccessAnchor>
                  <motion.div
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    transition={{ duration: 0.25 }}
                    className="text-center py-10"
                  >
                    <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center text-primary mb-6">
                      <CheckCircle2 size={40} />
                    </div>
                    <h2 className="text-2xl md:text-3xl font-display font-bold text-foreground">
                      {t("contact.message_envoye")}
                    </h2>
                    <p className="text-muted-foreground mt-3 max-w-md mx-auto leading-relaxed">
                      {t("contact.merci_pour_votre_message")}
                    </p>
                    <button
                      onClick={() => {
                        setSuccess(false);
                        setName("");
                        setEmail("");
                        setPhone("");
                        setMessage("");
                        setPlace(EMPTY_PLACE);
                        setSubject("Question générale");
                      }}
                      className="mt-6 px-6 py-2.5 rounded-[6px] font-semibold text-sm border-2 border-foreground text-foreground hover:bg-foreground hover:text-background transition-colors"
                    >
                      {t("contact.envoyer_un_autre_message")}
                    </button>
                  </motion.div>
                </SuccessAnchor>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  <div>
                    <h2 className="text-2xl font-display font-bold text-foreground">
                      {t("contact.ecrivez_nous")}
                    </h2>
                    <p className="text-sm text-muted-foreground mt-1">
                      {t("contact.tous_les_champs_marques")} <span className="text-destructive">*</span> {t("contact.sont_obligatoires")}
                    </p>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={t("contact.nom_complet")} required>
                      <input
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Sara Alaoui"
                        className={inputCx}
                      />
                    </Field>
                    <Field label={t("contact.email")} required>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="vous@email.com"
                        className={inputCx}
                      />
                    </Field>
                  </div>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={t("contact.telephone_optionnel")}>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="+212 6 00 00 00 00"
                        className={inputCx}
                      />
                    </Field>
                    <Field label={t("contact.sujet")} required>
                      <select
                        value={subject}
                        onChange={(e) => setSubject(e.target.value as (typeof SUBJECTS)[number])}
                        className={inputCx}
                      >
                        {SUBJECTS.map((s) => (
                          <option key={s} value={s}>
                            {t(`contact.subject_${SUBJECTS.indexOf(s)}`)}
                          </option>
                        ))}
                      </select>
                    </Field>
                  </div>

                  <Field label={t("contact.ville_ou_quartier_concerne")}>
                    <PlaceSearch
                      mode="any"
                      allowFree
                      showCounts={false}
                      value={place}
                      onChange={setPlace}
                      placeholder="Casablanca, Maârif…"
                    />
                  </Field>

                  {searchKind && (
                    <div className="grid sm:grid-cols-2 gap-4" data-testid="contact-search-fields">
                      <Field label={t("contact.chambres_min_max")}>
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={0}
                            max={20}
                            inputMode="numeric"
                            value={bedMin}
                            onChange={(e) => setBedMin(e.target.value)}
                            placeholder={t("contact.min")}
                            aria-label={t("contact.chambres_minimum")}
                            className={inputCx}
                          />
                          <input
                            type="number"
                            min={0}
                            max={20}
                            inputMode="numeric"
                            value={bedMax}
                            onChange={(e) => setBedMax(e.target.value)}
                            placeholder={t("contact.max")}
                            aria-label={t("contact.chambres_maximum")}
                            className={inputCx}
                          />
                        </div>
                      </Field>
                      <Field
                        label={
                          searchKind === "achat"
                            ? t("contact.budget_min_max")
                            : t("contact.loyer_par_mois_mad")
                        }
                      >
                        <div className="flex gap-2">
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={budMin}
                            onChange={(e) => setBudMin(e.target.value)}
                            placeholder={t("contact.min_2")}
                            aria-label={t("contact.budget_minimum")}
                            className={inputCx}
                          />
                          <input
                            type="number"
                            min={0}
                            inputMode="numeric"
                            value={budMax}
                            onChange={(e) => setBudMax(e.target.value)}
                            placeholder={t("contact.max_2")}
                            aria-label={t("contact.budget_maximum")}
                            className={inputCx}
                          />
                        </div>
                      </Field>
                      <Field label={t("contact.surface_minimum_m")}>
                        <input
                          type="number"
                          min={0}
                          inputMode="numeric"
                          value={surfMin}
                          onChange={(e) => setSurfMin(e.target.value)}
                          placeholder="80"
                          className={inputCx}
                        />
                      </Field>
                      <p className="text-xs text-foreground/60 self-end pb-2">
                        {t("contact.votre_numero_de_telephone")}
                      </p>
                      <label className="sm:col-span-2 flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={alertsOptIn}
                          onChange={(e) => setAlertsOptIn(e.target.checked)}
                          className="mt-0 h-6 w-6 shrink-0 accent-primary"
                        />
                        <span>
                          {consent.text.alert_label}
                          <span className="mt-0.5 block text-xs text-muted-foreground">
                            {consent.text.alert_confirm}
                          </span>
                        </span>
                      </label>
                    </div>
                  )}

                  <Field label={t("contact.votre_message")} required>
                    <textarea
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder={t("contact.decrivez_votre_projet_ou")}
                      rows={6}
                      className={`${inputCx} resize-none`}
                    />
                  </Field>

                  <LeadFormNotice
                    variant="wehome"
                    financing={financingOptIn}
                    onFinancing={searchKind ? setFinancingOptIn : undefined}
                  />

                  {error && (
                    <div className="rounded-xl bg-destructive/5 border border-destructive/30 p-3 flex items-start gap-2 text-sm text-destructive">
                      <AlertCircle size={16} className="shrink-0 mt-0.5" />
                      {error}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] font-bold bg-primary text-white shadow-lg shadow-black/5 hover:shadow-xl hover:shadow-black/5 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    {loading ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        {t("contact.envoi_en_cours")}
                      </>
                    ) : (
                      <>
                        <Send size={18} />
                        {t("contact.envoyer_le_message")}
                      </>
                    )}
                  </button>
                </form>
              )}
            </div>

            {/* Coordonnées */}
            <aside className="lg:col-span-2 space-y-6">
              <div className="bg-card border border-border rounded-3xl p-6 shadow-sm space-y-5">
                <h3 className="font-display font-bold text-foreground text-lg">{t("contact.nos_coordonnees")}</h3>

                <InfoRow
                  icon={<Phone size={18} />}
                  title={t("contact.telephone_whatsapp")}
                  body={
                    <a
                      href="tel:+212653535156"
                      className="inline-block py-1 text-sm text-foreground/80 hover:text-primary transition-colors"
                    >
                      +212 6 53 53 51 56
                    </a>
                  }
                />
                <InfoRow
                  icon={<Mail size={18} />}
                  title={t("contact.email_2")}
                  body={
                    <a
                      href="mailto:contact@wehome.ma"
                      className="inline-block py-1 text-sm text-foreground/80 hover:text-primary transition-colors"
                    >
                      contact@wehome.ma
                    </a>
                  }
                />
                <InfoRow
                  icon={<MapPin size={18} />}
                  title={t("contact.adresse")}
                  body={
                    <span className="text-sm text-foreground/80">
                      Boulevard Mohammed V<br />
                      {t("contact.casablanca_maroc")}
                    </span>
                  }
                />
                <InfoRow
                  icon={<Clock size={18} />}
                  title={t("contact.horaires")}
                  body={
                    <span className="text-sm text-foreground/80">
                      {t("contact.lundi_samedi")}
                      <br />
                      9h – 19h
                    </span>
                  }
                />
              </div>

              <a
                href={whatsappContact}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-center gap-2 w-full px-5 py-3.5 rounded-2xl bg-[#25D366] text-white font-bold shadow-lg shadow-[#25D366]/20 hover:shadow-xl hover:shadow-[#25D366]/30 hover:-translate-y-0.5 transition-all"
              >
                <MessageCircle size={20} />
                {t("contact.discutons_sur_whatsapp")}
              </a>
            </aside>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Sub-components
 * ────────────────────────────────────────────────────────────────────────── */

const inputCx =
  "w-full px-4 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm font-medium transition-all";

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  const { htmlFor, control } = useFieldControl(children);
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="block text-xs font-bold uppercase tracking-wide text-foreground/75 mb-1.5"
      >
        {label}
        {required && <span className="text-destructive ml-0.5">*</span>}
      </label>
      {control}
    </div>
  );
}

function InfoRow({
  icon,
  title,
  body,
}: {
  icon: React.ReactNode;
  title: string;
  body: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-primary shrink-0">
        {icon}
      </div>
      <div>
        <p className="text-[11px] font-bold uppercase tracking-wide text-muted-foreground">
          {title}
        </p>
        <div className="mt-0.5">{body}</div>
      </div>
    </div>
  );
}
