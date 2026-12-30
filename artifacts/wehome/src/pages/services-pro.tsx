import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { TFunction } from "i18next";
import { SuccessAnchor } from "@/components/SuccessAnchor";
import { motion } from "framer-motion";
import { Link } from "wouter";
import {
  Camera,
  Box,
  Crown,
  Sparkles,
  Check,
  ArrowRight,
  Phone,
  Award,
  Clock,
  Shield,
  TrendingDown,
  Building2,
  MessageCircle,
  ChevronDown,
  Wand2,
  Plane,
  FileText,
  Eye,
  Home,
  Key,
} from "lucide-react";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { supabase } from "@/lib/supabase";
import { formLimitMessage, isFormLimitError } from "@/lib/formLimit";
import { useToast } from "@/hooks/use-toast";

/* ────────────────────────────────────────────────────────────────────────────
   Service Pro — landing page de vente des packs (visuel, 3D, conciergerie)
   pour les particuliers qui publient un bien sur WeHome.
   Les demandes écrivent dans `leads` avec source: "Service Pro — Pack X"
   pour qu'on retrouve facilement la conversion côté CRM.
   ──────────────────────────────────────────────────────────────────────────── */

type PackKey =
  | "essentiel"
  | "signature"
  | "conciergerie"
  | "location-express"
  | "location-cle-en-main";

interface SalePack {
  key: PackKey;
  name: string;
  price: string;
  priceDetail?: string;
  tagline: string;
  highlight?: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  features: string[];
  cta: string;
  featured?: boolean;
}

const salePacks = (t: TFunction): SalePack[] => [
  {
    key: "essentiel",
    name: "Essentiel",
    price: "2 990 MAD",
    tagline: t("svcpro.le_minimum_pour_ne"),
    icon: Camera,
    features: [
      t("svcpro.15_photos_ia_retouchees"),
      t("svcpro.home_staging_virtuel_sur"),
      t("svcpro.plan_2d_du_bien"),
      t("svcpro.annonce_redigee_par_un"),
      t("svcpro.diffusion_sur_wehome_2"),
      t("svcpro.mise_en_ligne_sous"),
    ],
    cta: t("svcpro.choisir_essentiel"),
  },
  {
    key: "signature",
    name: "Signature",
    price: "6 990 MAD",
    tagline: t("svcpro.niveau_agence_sans_la"),
    highlight: t("svcpro.le_plus_choisi"),
    icon: Crown,
    featured: true,
    features: [
      t("svcpro.tout_l_essentiel"),
      "Visite 3D immersive (type Matterport)",
      t("svcpro.video_drone_si_bien"),
      t("svcpro.estimation_pro_avec_analyse"),
      t("svcpro.diffusion_etendue_5_a"),
      t("svcpro.badge_bien_verifie_wehome"),
      t("svcpro.mise_en_ligne_sous_2"),
    ],
    cta: t("svcpro.choisir_signature"),
  },
  {
    key: "conciergerie",
    name: "Conciergerie",
    price: "14 990 MAD",
    priceDetail: t("svcpro.0_5_a_la"),
    tagline: t("svcpro.vous_voulez_vendre_pas"),
    icon: Award,
    features: [
      "Tout Signature",
      t("svcpro.gestion_complete_des_visites"),
      t("svcpro.qualification_et_filtrage_des"),
      t("svcpro.negociation_menee_par_notre"),
      t("svcpro.accompagnement_jusqu_a_la"),
      t("svcpro.garantie_resultat_vendu_en"),
      t("svcpro.suivi_whatsapp_dedie_7j"),
    ],
    cta: "Demander Conciergerie",
  },
];

const rentalPacks = (t: TFunction): SalePack[] => [
  {
    key: "location-express",
    name: "Location Express",
    price: "1 990 MAD",
    tagline: t("svcpro.pour_louer_vite_au"),
    icon: Home,
    features: [
      t("svcpro.10_photos_ia_retouchees"),
      t("svcpro.home_staging_virtuel_sur_2"),
      t("svcpro.annonce_redigee_diffusion_wehome"),
      t("svcpro.mise_en_ligne_sous_3"),
    ],
    cta: t("svcpro.choisir_express"),
  },
  {
    key: "location-cle-en-main",
    name: "Location Clé en Main",
    price: "3 990 MAD",
    priceDetail: t("svcpro.50_du_1er_mois"),
    tagline: t("svcpro.on_s_occupe_de"),
    icon: Key,
    features: [
      "Tout Express",
      t("svcpro.visite_3d_video_verticale"),
      t("svcpro.gestion_des_visites_et"),
      t("svcpro.verification_dossier_locataire_employeur"),
      t("svcpro.redaction_du_bail_conforme"),
      t("svcpro.diffusion_etendue_5_portails"),
    ],
    cta: t("svcpro.choisir_cle_en_main"),
  },
];

const processSteps = (t: TFunction) => [
  {
    icon: MessageCircle,
    title: t("svcpro.vous_nous_contactez"),
    desc: t("svcpro.formulaire_ou_whatsapp_nous"),
  },
  {
    icon: Camera,
    title: t("svcpro.shooting_visite_3d"),
    desc: t("svcpro.notre_equipe_passe_chez"),
  },
  {
    icon: Wand2,
    title: t("svcpro.magie_ia_mise_en"),
    desc: t("svcpro.retouches_home_staging_virtuel"),
  },
  {
    icon: Eye,
    title: t("svcpro.visiteurs_qualifies"),
    desc: t("svcpro.vous_recevez_les_contacts"),
  },
];

const faqItems = (t: TFunction) => [
  {
    q: t("svcpro.en_quoi_vous_etes"),
    a: t("svcpro.une_agence_a_2"),
  },
  {
    q: t("svcpro.comment_vos_photos_ia"),
    a: t("svcpro.nos_retouches_utilisent_les"),
  },
  {
    q: t("svcpro.la_visite_3d_c"),
    a: t("svcpro.oui_et_plus_que"),
  },
  {
    q: t("svcpro.est_ce_que_je"),
    a: t("svcpro.oui_le_pack_essentiel"),
  },
  {
    q: t("svcpro.garantie_resultat_sur_conciergerie"),
    a: t("svcpro.si_votre_bien_n"),
  },
  {
    q: t("svcpro.et_si_je_veux"),
    a: t("svcpro.add_ons_disponibles_a"),
  },
];

const comparison = (t: TFunction) => [
  {
    feature: t("svcpro.photos_professionnelles_retouchees"),
    wehome: true,
    agence: true,
    avito: false,
  },
  {
    feature: t("svcpro.home_staging_virtuel_ia"),
    wehome: true,
    agence: false,
    avito: false,
  },
  {
    feature: t("svcpro.visite_3d_immersive"),
    wehome: true,
    agence: t("svcpro.rare"),
    avito: false,
  },
  {
    feature: t("svcpro.estimation_pro_comparative"),
    wehome: true,
    agence: true,
    avito: false,
  },
  {
    feature: t("svcpro.diffusion_multi_portails"),
    wehome: true,
    agence: true,
    avito: false,
  },
  {
    feature: t("svcpro.gestion_des_visites"),
    wehome: t("svcpro.cell_pack_conciergerie"),
    agence: true,
    avito: false,
  },
  {
    feature: t("svcpro.cout_total_sur_vente"),
    wehome: "≈ 25 000 MAD",
    agence: "50 000 MAD",
    avito: t("svcpro.gratuit"),
    highlight: true,
  },
];

export default function ServicesProPage() {
  const { t } = useTranslation();
  const { toast } = useToast();
  const [success, setSuccess] = useState(false);
  const [selectedPack, setSelectedPack] = useState<PackKey>("signature");
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    phone: "",
    email: "",
    city: "",
    propertyType: "Appartement",
    transaction: "Vente",
    surface: "",
    message: "",
  });

  const setField =
    (k: keyof typeof form) =>
    (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
      setForm((s) => ({ ...s, [k]: e.target.value }));

  function packLabel(key: PackKey): string {
    const all = [...salePacks(t), ...rentalPacks(t)];
    return all.find((p) => p.key === key)?.name ?? key;
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name || !form.phone) {
      toast({
        title: t("svcpro.champs_requis"),
        description: t("svcpro.merci_d_indiquer_au"),
      });
      return;
    }
    setSubmitting(true);
    try {
      const { error } = await supabase.from("leads").insert({
        name: form.name,
        phone: form.phone,
        email: form.email || null,
        notes: [
          `Pack souhaité : ${packLabel(selectedPack)}`,
          `Transaction : ${form.transaction}`,
          `Type de bien : ${form.propertyType}`,
          form.city ? `Ville : ${form.city}` : null,
          form.surface ? `Surface : ${form.surface} m²` : null,
          form.message ? `Message : ${form.message}` : null,
        ]
          .filter(Boolean)
          .join("\n"),
        source: `Service Pro — ${packLabel(selectedPack)}`,
        status: "New",
        created_at: new Date().toISOString(),
      });
      if (error) throw error;
      setSuccess(true);
      setForm({
        name: "",
        phone: "",
        email: "",
        city: "",
        propertyType: "Appartement",
        transaction: "Vente",
        surface: "",
        message: "",
      });
    } catch (err) {
      console.error(err);
      toast({
        title: t("svcpro.erreur"),
        description: isFormLimitError(err)
          ? formLimitMessage()
          : t("svcpro.impossible_d_envoyer_la"),
      });
    } finally {
      setSubmitting(false);
    }
  }

  function choosePack(key: PackKey) {
    setSelectedPack(key);
    setSuccess(false);
    const formEl = document.getElementById("service-pro-form");
    if (formEl) formEl.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <div className="min-h-screen bg-background">
      <Navbar theme="light" />

      {/* HERO */}
      {!success && (
        <section className="relative pt-32 pb-20 overflow-hidden">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl -translate-y-1/4 translate-x-1/4" />
          <div className="absolute bottom-0 left-0 w-96 h-96 bg-accent/10 rounded-full blur-3xl translate-y-1/4 -translate-x-1/4" />

          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6 }}
              className="text-center"
            >
              <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary text-sm font-medium mb-6">
                <Sparkles size={16} />
                {t("svcpro.services_pro_pour_particuliers")}
              </div>
              <h1 className="text-5xl md:text-6xl lg:text-7xl font-display font-bold text-foreground mb-6 leading-tight">
                {t("svcpro.vendez_comme_un_particulier")}
                <br />
                <span className="text-primary">{t("svcpro.avec_les_armes_d")}</span>
              </h1>
              <p className="text-xl text-muted-foreground max-w-3xl mx-auto mb-10">
                {t("svcpro.photos_ia_retouchees_home")}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <button
                  onClick={() =>
                    document.getElementById("packs")?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="px-8 py-4 bg-primary text-primary-foreground rounded-xl font-bold text-lg flex items-center gap-3 shadow-lg shadow-black/5 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  {t("svcpro.voir_les_packs")}
                  <ArrowRight size={20} />
                </button>
                <a
                  href="https://wa.me/212653535156?text=Bonjour%20WeHome%2C%20je%20veux%20en%20savoir%20plus%20sur%20vos%20Services%20Pro"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-8 py-4 bg-secondary text-secondary-foreground border border-border rounded-xl font-bold text-lg flex items-center gap-3 hover:bg-secondary/80 hover:-translate-y-1 transition-all duration-300"
                >
                  <Phone size={20} />
                  {t("svcpro.parler_a_un_conseiller")}
                </a>
              </div>

              {/* Trust strip */}
              <div className="mt-16 grid grid-cols-2 md:grid-cols-4 gap-8 max-w-4xl mx-auto">
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-display font-bold text-primary mb-1">
                    - 50 %
                  </div>
                  <div className="text-sm text-muted-foreground">{t("svcpro.vs_commission_agence")}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-display font-bold text-primary mb-1">
                    48 h
                  </div>
                  <div className="text-sm text-muted-foreground">{t("svcpro.de_mise_en_ligne")}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-display font-bold text-primary mb-1">
                    90 j
                  </div>
                  <div className="text-sm text-muted-foreground">{t("svcpro.garantie_resultat")}</div>
                </div>
                <div className="text-center">
                  <div className="text-3xl md:text-4xl font-display font-bold text-primary mb-1">
                    7+
                  </div>
                  <div className="text-sm text-muted-foreground">{t("svcpro.portails_de_diffusion")}</div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>
      )}

      {/* PACKS VENTE */}
      <section id="packs" className="py-20 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4">
              {t("svcpro.pour_vendre_votre_bien")}
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t("svcpro.trois_niveaux_d_accompagnement")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
            {salePacks(t).map((pack, i) => {
              const Icon = pack.icon;
              return (
                <motion.div
                  key={pack.key}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  className={`relative rounded-3xl p-8 border ${
                    pack.featured
                      ? "bg-card border-primary shadow-sm shadow-black/5 scale-105 md:scale-100 md:-translate-y-4"
                      : "bg-card border-border"
                  }`}
                >
                  {pack.highlight && (
                    <div className="absolute -top-4 left-1/2 -translate-x-1/2 px-4 py-1.5 bg-primary text-primary-foreground text-xs font-bold rounded-full shadow-lg">
                      {pack.highlight}
                    </div>
                  )}

                  <div
                    className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 ${
                      pack.featured
                        ? "bg-primary text-primary-foreground"
                        : "bg-primary/10 text-primary"
                    }`}
                  >
                    <Icon size={28} />
                  </div>

                  <h3 className="text-2xl font-display font-bold text-foreground mb-2">
                    {t(`svcpro.pack_${pack.key}`)}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6">{pack.tagline}</p>

                  <div className="mb-8">
                    <div className="text-4xl font-display font-bold text-foreground">
                      {pack.price}
                    </div>
                    {pack.priceDetail && (
                      <div className="text-sm text-muted-foreground mt-1">{pack.priceDetail}</div>
                    )}
                  </div>

                  <ul className="space-y-3 mb-8">
                    {pack.features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm">
                        <Check size={18} className="text-primary shrink-0 mt-0.5" />
                        <span className="text-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>

                  <button
                    onClick={() => choosePack(pack.key)}
                    className={`w-full py-3 px-6 rounded-xl font-bold text-base flex items-center justify-center gap-2 transition-all ${
                      pack.featured
                        ? "bg-primary text-primary-foreground hover:shadow-lg hover:-translate-y-0.5"
                        : "bg-secondary text-secondary-foreground border border-border hover:bg-secondary/80"
                    }`}
                  >
                    {pack.cta}
                    <ArrowRight size={18} />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* COMPARAISON */}
      <section className="py-20 bg-background">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4">
              {t("svcpro.pourquoi_pas_une_agence")}
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t("svcpro.comparons_honnetement_sur_une")}
            </p>
          </div>

          <div className="bg-card rounded-3xl border border-border overflow-hidden shadow-xl">
            <div className="grid grid-cols-4 gap-0 bg-secondary/50 border-b border-border">
              <div className="p-4 md:p-6 font-semibold text-sm md:text-base text-foreground">
                {t("svcpro.critere")}
              </div>
              <div className="p-4 md:p-6 text-center font-bold text-sm md:text-base text-primary bg-primary/5">
                {t("svcpro.wehome_pro")}
              </div>
              <div className="p-4 md:p-6 text-center font-semibold text-sm md:text-base text-muted-foreground">
                {t("svcpro.agence_classique")}
              </div>
              <div className="p-4 md:p-6 text-center font-semibold text-sm md:text-base text-muted-foreground">
                {t("svcpro.avito_seul")}
              </div>
            </div>
            {comparison(t).map((row, i) => (
              <div
                key={i}
                className={`grid grid-cols-4 gap-0 border-b border-border last:border-b-0 ${
                  row.highlight ? "bg-primary/5 font-bold" : ""
                }`}
              >
                <div className="p-4 md:p-6 text-sm md:text-base text-foreground">{row.feature}</div>
                <div className="p-4 md:p-6 text-center bg-primary/5">
                  <CellValue value={row.wehome} positive />
                </div>
                <div className="p-4 md:p-6 text-center">
                  <CellValue value={row.agence} />
                </div>
                <div className="p-4 md:p-6 text-center">
                  <CellValue value={row.avito} />
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 p-6 rounded-2xl bg-accent/10 border border-accent/30 flex flex-col md:flex-row items-center gap-4 text-center md:text-left">
            <TrendingDown className="text-accent shrink-0" size={32} />
            <div>
              <div className="font-display font-bold text-lg text-foreground">
                {t("svcpro.sur_une_vente_a")}
              </div>
              <div className="text-sm text-muted-foreground mt-1">
                {t("svcpro.pour_le_meme_niveau")}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* PROCESS */}
      <section className="py-20 bg-secondary/30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-16">
            <h2 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4">
              {t("svcpro.comment_ca_se_passe")}
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t("svcpro.de_votre_demande_a")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
            {processSteps(t).map((step, i) => {
              const Icon = step.icon;
              return (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 20 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.4, delay: i * 0.1 }}
                  className="relative bg-card rounded-2xl p-6 border border-border"
                >
                  <div className="absolute -top-3 -left-3 w-10 h-10 bg-primary text-primary-foreground rounded-xl flex items-center justify-center font-display font-bold text-lg shadow-lg">
                    {i + 1}
                  </div>
                  <div className="w-12 h-12 rounded-xl bg-primary/10 text-primary flex items-center justify-center mb-4 mt-2">
                    <Icon size={24} />
                  </div>
                  <h3 className="font-display font-bold text-lg text-foreground mb-2">
                    {step.title}
                  </h3>
                  <p className="text-sm text-muted-foreground">{step.desc}</p>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* PACKS LOCATION */}
      <section className="py-20 bg-background">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-accent/10 text-accent text-sm font-medium mb-4">
              <Key size={16} />
              {t("svcpro.vous_louez_plutot_que")}
            </div>
            <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-4">
              {t("svcpro.packs_special_location")}
            </h2>
            <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
              {t("svcpro.meme_logique_on_rend")}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 lg:gap-8">
            {rentalPacks(t).map((pack, i) => {
              const Icon = pack.icon;
              return (
                <motion.div
                  key={pack.key}
                  initial={{ opacity: 0, y: 30 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ duration: 0.5, delay: i * 0.1 }}
                  className="bg-card rounded-3xl p-8 border border-border"
                >
                  <div className="w-14 h-14 rounded-2xl bg-accent/10 text-accent flex items-center justify-center mb-6">
                    <Icon size={28} />
                  </div>
                  <h3 className="text-2xl font-display font-bold text-foreground mb-2">
                    {t(`svcpro.pack_${pack.key}`)}
                  </h3>
                  <p className="text-sm text-muted-foreground mb-6">{pack.tagline}</p>
                  <div className="mb-8">
                    <div className="text-3xl font-display font-bold text-foreground">
                      {pack.price}
                    </div>
                    {pack.priceDetail && (
                      <div className="text-sm text-muted-foreground mt-1">{pack.priceDetail}</div>
                    )}
                  </div>
                  <ul className="space-y-3 mb-8">
                    {pack.features.map((f, idx) => (
                      <li key={idx} className="flex items-start gap-3 text-sm">
                        <Check size={18} className="text-accent shrink-0 mt-0.5" />
                        <span className="text-foreground">{f}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    onClick={() => choosePack(pack.key)}
                    className="w-full py-3 px-6 rounded-xl font-bold text-base bg-secondary text-secondary-foreground border border-border hover:bg-secondary/80 flex items-center justify-center gap-2 transition-all"
                  >
                    {pack.cta}
                    <ArrowRight size={18} />
                  </button>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* FORM */}
      <section id="service-pro-form" className="py-20 bg-secondary/30">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="bg-card rounded-3xl p-8 md:p-12 border border-border shadow-sm">
            <div className="text-center mb-8">
              <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground mb-3">
                {t("svcpro.reservez_votre_pack")}
              </h2>
              <p className="text-muted-foreground">
                {t("svcpro.nous_vous_recontactons_rapidement")}
              </p>
            </div>

            {success ? (
              <SuccessAnchor>
                <div className="text-center py-6">
                  <h3 className="text-2xl font-display font-bold text-foreground mb-2">
                    {t("svcpro.demande_envoyee")}
                  </h3>
                  <p className="text-muted-foreground">{t("svcpro.nous_vous_recontactons_rapidement_2")}</p>
                </div>
              </SuccessAnchor>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                {/* Pack sélectionné — pills */}
                <div>
                  <label className="block text-sm font-semibold text-foreground mb-3">
                    {t("svcpro.pack_souhaite")}
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {[...salePacks(t), ...rentalPacks(t)].map((p) => (
                      <button
                        type="button"
                        key={p.key}
                        onClick={() => setSelectedPack(p.key)}
                        className={`px-4 py-2 rounded-xl text-sm font-medium border transition-all ${
                          selectedPack === p.key
                            ? "bg-primary text-primary-foreground border-primary"
                            : "bg-background text-foreground border-border hover:border-primary/50"
                        }`}
                      >
                        {t(`svcpro.pack_${p.key}`)}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <Field label={t("svcpro.nom_complet")} required>
                    <input
                      type="text"
                      value={form.name}
                      onChange={setField("name")}
                      required
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Sara Alaoui"
                    />
                  </Field>
                  <Field label={t("svcpro.telephone_whatsapp_de_preference")} required>
                    <input
                      type="tel"
                      value={form.phone}
                      onChange={setField("phone")}
                      required
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="+212 6 XX XX XX XX"
                    />
                  </Field>
                  <Field label="Email">
                    <input
                      type="email"
                      value={form.email}
                      onChange={setField("email")}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="vous@email.com"
                    />
                  </Field>
                  <Field label={t("svcpro.ville_du_bien")}>
                    <input
                      type="text"
                      value={form.city}
                      onChange={setField("city")}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="Casablanca, Rabat, Marrakech…"
                    />
                  </Field>
                  <Field label={t("svcpro.transaction")}>
                    <select
                      value={form.transaction}
                      onChange={setField("transaction")}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="Vente">{t("svcpro.opt_sale")}</option>
                      <option value="Location">{t("svcpro.opt_rent")}</option>
                    </select>
                  </Field>
                  <Field label={t("svcpro.type_de_bien")}>
                    <select
                      value={form.propertyType}
                      onChange={setField("propertyType")}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    >
                      <option value="Appartement">{t("svcpro.opt_apartment")}</option>
                      <option value="Villa">{t("svcpro.opt_villa")}</option>
                      <option value="Riad">{t("svcpro.opt_riad")}</option>
                      <option value="Maison">{t("svcpro.opt_house")}</option>
                      <option value="Terrain">{t("svcpro.opt_land")}</option>
                      <option value="Local commercial">{t("svcpro.opt_shop")}</option>
                      <option value="Bureau">{t("svcpro.opt_office")}</option>
                    </select>
                  </Field>
                  <Field label={t("svcpro.surface_approximative_m")}>
                    <input
                      type="text"
                      value={form.surface}
                      onChange={setField("surface")}
                      className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                      placeholder="120"
                    />
                  </Field>
                </div>

                <Field label={t("svcpro.message_optionnel")}>
                  <textarea
                    value={form.message}
                    onChange={setField("message")}
                    rows={4}
                    className="w-full px-4 py-3 rounded-xl border border-border bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-primary resize-none"
                    placeholder={t("svcpro.delai_souhaite_contraintes_particulieres")}
                  />
                </Field>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full py-4 bg-primary text-primary-foreground rounded-xl font-bold text-lg flex items-center justify-center gap-3 shadow-lg shadow-black/5 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 disabled:opacity-60 disabled:translate-y-0"
                >
                  {submitting ? t("svcpro.envoi_en_cours") : t("svcpro.envoyer_ma_demande")}
                  {!submitting && <ArrowRight size={20} />}
                </button>

                <p className="text-xs text-muted-foreground text-center">
                  {t("svcpro.en_envoyant_ce_formulaire")}
                </p>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="py-20 bg-background">
        <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center mb-12">
            <h2 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-4">
              {t("svcpro.questions_frequentes")}
            </h2>
          </div>
          <div className="space-y-3">
            {faqItems(t).map((item, i) => (
              <div key={i} className="bg-card rounded-2xl border border-border overflow-hidden">
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  className="w-full flex items-center justify-between p-5 md:p-6 text-left"
                >
                  <span className="font-display font-semibold text-base md:text-lg text-foreground pr-4">
                    {item.q}
                  </span>
                  <ChevronDown
                    size={20}
                    className={`shrink-0 text-muted-foreground transition-transform ${
                      openFaq === i ? "rotate-180" : ""
                    }`}
                  />
                </button>
                {openFaq === i && (
                  <div className="px-5 md:px-6 pb-5 md:pb-6 text-sm md:text-base text-muted-foreground leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="py-20 bg-secondary/30">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.6 }}
            className="bg-card rounded-[3rem] p-10 md:p-16 border border-border shadow-sm text-center relative overflow-hidden"
          >
            <div className="absolute top-0 right-0 w-64 h-64 bg-primary/10 rounded-full blur-3xl -translate-y-1/2 translate-x-1/2" />
            <div className="absolute bottom-0 left-0 w-64 h-64 bg-accent/10 rounded-full blur-3xl translate-y-1/2 -translate-x-1/2" />
            <div className="relative z-10">
              <h2 className="text-4xl md:text-5xl font-display font-bold text-foreground mb-6">
                {t("svcpro.vendez_vite_vendez_bien")}
              </h2>
              <p className="text-xl text-muted-foreground mb-10 max-w-2xl mx-auto">
                {t("svcpro.nous_vous_recontactons_rapidement_3")}
              </p>
              <div className="flex flex-col sm:flex-row gap-4 justify-center items-center">
                <button
                  onClick={() =>
                    document
                      .getElementById("service-pro-form")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="px-8 py-4 bg-primary text-primary-foreground rounded-xl font-bold text-lg flex items-center gap-3 shadow-lg shadow-black/5 hover:shadow-xl hover:-translate-y-1 transition-all duration-300"
                >
                  {t("svcpro.reserver_maintenant")}
                  <ArrowRight size={20} />
                </button>
                <a
                  href="https://wa.me/212653535156?text=Bonjour%20WeHome%2C%20je%20veux%20en%20savoir%20plus%20sur%20vos%20Services%20Pro"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-8 py-4 bg-secondary text-secondary-foreground border border-border rounded-xl font-bold text-lg flex items-center gap-3 hover:bg-secondary/80 hover:-translate-y-1 transition-all duration-300"
                >
                  <Phone size={20} />
                  WhatsApp direct
                </a>
              </div>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/* ──────────────── Helpers ──────────────── */

function Field({
  label,
  required,
  children,
}: {
  label: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="block">
      <span className="block text-sm font-semibold text-foreground mb-2">
        {label}
        {required && <span className="text-primary ml-1">*</span>}
      </span>
      {children}
    </label>
  );
}

function CellValue({ value, positive }: { value: boolean | string; positive?: boolean }) {
  if (value === true) {
    return (
      <Check size={20} className={`mx-auto ${positive ? "text-primary" : "text-foreground"}`} />
    );
  }
  if (value === false) {
    return <span className="text-muted-foreground text-xl">—</span>;
  }
  return (
    <span
      className={`text-sm md:text-base ${positive ? "text-primary font-semibold" : "text-foreground"}`}
    >
      {value}
    </span>
  );
}
