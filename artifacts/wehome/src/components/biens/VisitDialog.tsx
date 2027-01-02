import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { Calendar, CheckCircle, Loader2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LeadFormNotice } from "@/components/forms/LeadFormNotice";
import { BUYER_ALERT_SOURCES, shouldRecordConsent } from "@/lib/buyerAlertConsent";
import { useConsentTexts } from "@/lib/consentTexts";
import {
  recordBuyerAlertConsent,
  recordFinancingConsent,
  requestVisit,
  type Property,
} from "@/lib/data";
import { formLimitMessage, isFormLimitError } from "@/lib/formLimit";
import { FINANCING_SOURCES, shouldRecordFinancing } from "@/lib/leadTransparency";
import { MAX_SLOTS, proposeSlots } from "@/lib/visitSlots";

/**
 * The visit-request window ("Demander une visite"): slots, name, phone, optional e-mail, the alert consent and the financing notice, each unticked by default.
 * Used by the listing page and by the one-home-at-a-time view. Nothing is sent until the visitor presses the button.
 */
export function VisitDialog({
  property,
  open,
  onOpenChange,
  onSent,
}: {
  property: Property;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called once the request went through (the page counts the contact). */
  onSent?: () => void;
}) {
  const { t } = useTranslation();
  const consent = useConsentTexts();
  const [rdvName, setRdvName] = useState("");
  const [rdvPhone, setRdvPhone] = useState("");
  const [rdvEmail, setRdvEmail] = useState("");
  // Opt-in to buyer alerts: unticked by default, needs an e-mail address.
  const [rdvAlertsOptIn, setRdvAlertsOptIn] = useState(false);
  // Separate, never pre-ticked: "contacted about financing" (CRM ADR-043). One per form.
  const [rdvFinancing, setRdvFinancing] = useState(false);
  const [rdvSlots, setRdvSlots] = useState<string[]>([]);
  const [rdvHoney, setRdvHoney] = useState("");
  const slotDays = useMemo(() => proposeSlots(), []);
  const [rdvLoading, setRdvLoading] = useState(false);
  const [rdvSuccess, setRdvSuccess] = useState(false);
  const [rdvError, setRdvError] = useState("");

  const handleRdvSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (rdvHoney) return; // a bot filled the hidden field: pretend it worked, send nothing
    if (!rdvName || !rdvPhone || rdvSlots.length === 0) return;
    setRdvLoading(true);
    setRdvError("");
    try {
      await requestVisit({
        property_id: property.id,
        property_title: property.title,
        agent_name: property.agent,
        visitor_name: rdvName,
        visitor_phone: rdvPhone,
        visitor_email: rdvEmail || undefined,
        slots: rdvSlots,
        notes: `Demande depuis wehome.ma — Réf: ${property.reference ?? property.id}`,
      });
      if (shouldRecordConsent(rdvAlertsOptIn, rdvEmail))
        await recordBuyerAlertConsent(rdvEmail, BUYER_ALERT_SOURCES.visit, consent.lang);
      if (shouldRecordFinancing(rdvFinancing, rdvPhone))
        await recordFinancingConsent(rdvPhone, FINANCING_SOURCES.visit, consent.lang);
      setRdvSuccess(true);
      onSent?.();
    } catch (err) {
      setRdvError(isFormLimitError(err) ? formLimitMessage() : t("bien.votre_demande_n_a"));
    } finally {
      setRdvLoading(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        onOpenChange(next);
        if (!next) {
          setRdvSuccess(false);
          setRdvError("");
        }
      }}
    >
      <DialogContent className="sm:max-w-md rounded-3xl flex flex-col gap-0 p-0 overflow-hidden">
        <DialogHeader className="px-6 pt-6 pb-3">
          <DialogTitle className="font-display text-xl">
            {t("bien.demander_une_visite")}
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">
            {property?.title} — {property?.location}
          </DialogDescription>
        </DialogHeader>

        {rdvSuccess ? (
          <div className="text-center px-6 pb-6 pt-3">
            <div className="w-14 h-14 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={28} className="text-green-600" />
            </div>
            <p className="font-display font-bold text-foreground text-lg mb-2">
              {t("bien.demande_envoyee")}
            </p>
            <p className="text-sm text-muted-foreground">
              {t("bien.votre_conseiller_vous_contactera")}
            </p>
            <button
              onClick={() => onOpenChange(false)}
              className="mt-5 px-6 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-colors"
            >
              {t("bien.fermer")}
            </button>
          </div>
        ) : (
          <form onSubmit={handleRdvSubmit} className="flex min-h-0 flex-1 flex-col">
            <div className="flex-1 min-h-0 overflow-y-auto px-6 pb-4 space-y-4">
              <fieldset>
                <legend className="block text-xs font-semibold text-foreground/70 mb-1.5 uppercase tracking-wider">
                  {t("bien.slots_legend", { max: MAX_SLOTS })}
                </legend>
                <div className="space-y-2 max-h-56 overflow-y-auto pr-1">
                  {slotDays.map((d) => (
                    <div key={d.day} className="flex items-center gap-2">
                      <span className="w-28 shrink-0 text-xs font-medium capitalize text-foreground/70">
                        {d.label}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {d.slots.map((sl) => {
                          const on = rdvSlots.includes(sl.iso);
                          return (
                            <button
                              key={sl.iso}
                              type="button"
                              aria-pressed={on}
                              disabled={!on && rdvSlots.length >= MAX_SLOTS}
                              onClick={() =>
                                setRdvSlots((cur) =>
                                  cur.includes(sl.iso)
                                    ? cur.filter((x) => x !== sl.iso)
                                    : [...cur, sl.iso]
                                )
                              }
                              className={`min-h-10 px-3 rounded-xl border text-sm font-semibold transition-colors disabled:opacity-40 ${on ? "bg-primary text-white border-primary" : "bg-muted/50 border-border/50 hover:border-primary"}`}
                            >
                              {sl.time}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-1.5 text-xs text-muted-foreground">
                  {t("bien.choisissez_les_moments_qui")}
                </p>
              </fieldset>
              <input
                type="text"
                tabIndex={-1}
                autoComplete="off"
                aria-hidden="true"
                value={rdvHoney}
                onChange={(e) => setRdvHoney(e.target.value)}
                className="hidden"
                name="website"
              />

              <div>
                <label
                  htmlFor="rdv-f1"
                  className="block text-xs font-semibold text-foreground/70 mb-1.5 uppercase tracking-wider"
                >
                  {t("bien.votre_nom_2")}
                </label>
                <input
                  id="rdv-f1"
                  type="text"
                  required
                  value={rdvName}
                  onChange={(e) => setRdvName(e.target.value)}
                  placeholder={t("bien.prenom_et_nom")}
                  className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="rdv-f2"
                  className="block text-xs font-semibold text-foreground/70 mb-1.5 uppercase tracking-wider"
                >
                  {t("bien.telephone_2")}
                </label>
                <input
                  id="rdv-f2"
                  type="tel"
                  required
                  value={rdvPhone}
                  onChange={(e) => setRdvPhone(e.target.value)}
                  placeholder="06 XX XX XX XX"
                  className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                />
              </div>

              <div>
                <label
                  htmlFor="rdv-f3"
                  className="block text-xs font-semibold text-foreground/70 mb-1.5 uppercase tracking-wider"
                >
                  {t("bien.email_optionnel_2")}
                </label>
                <input
                  id="rdv-f3"
                  type="email"
                  value={rdvEmail}
                  onChange={(e) => setRdvEmail(e.target.value)}
                  placeholder="votre@email.com"
                  className="w-full px-4 py-3 rounded-xl bg-muted/50 border border-border/50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all text-sm font-medium"
                />
                <label className="mt-3 flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={rdvAlertsOptIn}
                    onChange={(e) => setRdvAlertsOptIn(e.target.checked)}
                    className="mt-0 h-6 w-6 shrink-0 accent-primary"
                  />
                  <span>
                    {consent.text.alert_label}
                    <span className="mt-0.5 block text-xs text-muted-foreground">
                      {consent.text.alert_confirm}
                    </span>
                  </span>
                </label>
                <div className="mt-3">
                  <LeadFormNotice financing={rdvFinancing} onFinancing={setRdvFinancing} />
                </div>
              </div>
            </div>
            {/* Sticky footer: the button never leaves the screen, whatever the height of the form. */}
            <div className="shrink-0 border-t bg-background px-6 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
              {rdvError && <p className="mb-2 text-xs text-destructive">{rdvError}</p>}
              {rdvSlots.length === 0 && (
                <p className="mb-2 text-xs text-muted-foreground">
                  {t("bien.choisissez_au_moins_un")}
                </p>
              )}
              <button
                type="submit"
                disabled={rdvLoading || rdvSlots.length === 0}
                className="w-full min-h-12 py-3 rounded-xl bg-primary text-white font-bold flex items-center justify-center gap-2 hover:bg-primary/90 transition-colors disabled:opacity-60"
              >
                {rdvLoading ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Calendar size={18} />
                )}
                {rdvLoading ? t("bien.envoi_en_cours_2") : t("bien.envoyer_la_demande")}
              </button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
