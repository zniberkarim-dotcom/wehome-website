import { useState, useRef } from "react";
import { SuccessAnchor } from "@/components/SuccessAnchor";
import { useFieldControl } from "@/components/forms/fieldId";
import { Link, useSearch } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Home as HomeIcon,
  MapPin,
  Banknote,
  Square,
  Bed,
  Bath,
  Sofa,
  Camera,
  X,
  Loader2,
  Upload,
  CheckCircle2,
  ShieldCheck,
  Clock,
  Sparkles,
  Phone,
  ArrowRight,
  AlertCircle,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Navbar } from "@/components/layout/Navbar";
import { Footer } from "@/components/layout/Footer";
import { PlaceSearch } from "@/components/geo/PlaceSearch";
import { EMPTY_PLACE, flagFreePlaces, type PlaceValue } from "@/lib/geo";
import { SERVICES_PRO_ENABLED } from "@/lib/features";
import { PROPERTY_TYPES, submitParticulierProperty, type ParticulierSubmission } from "@/lib/data";
import {
  EMPTY_LAND_INPUT,
  LAND_LEGAL_KEYS,
  LAND_MISSING_CODES,
  LAND_USE_KEYS,
  buildLandSubmission,
  isLandType,
  landFactsOf,
  landWarnings,
  pricePerM2,
  priceToTotal,
  surfaceToM2,
  type LandFormInput,
  type TriState,
} from "@/lib/land";
import {
  MAX_PHOTOS,
  PHOTO_TYPES,
  PhotoUploadError,
  compressPhoto,
  fileProblem,
  inParallel,
  uploadSellerPhoto,
  type PhotoError,
} from "@/lib/seller-photos";

/** DB values paired with i18n keys — toggle state continues to use the FR backend value. */
const FEATURES_LIST: { value: string; labelKey: string }[] = [
  { value: "Parking", labelKey: "publier.feature_parking" },
  { value: "Piscine", labelKey: "publier.feature_pool" },
  { value: "Ascenseur", labelKey: "publier.feature_elevator" },
  { value: "Gardien", labelKey: "publier.feature_doorman" },
  { value: "Terrasse", labelKey: "publier.feature_terrace" },
  { value: "Jardin", labelKey: "publier.feature_garden" },
  { value: "Climatisation", labelKey: "publier.feature_ac" },
  { value: "Balcon", labelKey: "publier.feature_balcony" },
  { value: "Garage", labelKey: "publier.feature_garage" },
  { value: "Cave", labelKey: "publier.feature_cellar" },
];

const whatsappVendre = `https://wa.me/212653535156?text=${encodeURIComponent(
  "Bonjour WeHome,\n\nJe préfère parler à un conseiller pour publier mon bien.\n\nMerci !"
)}`;

export default function PublierPage() {
  const { t } = useTranslation();
  // ── Form state ─────────────────────────────────────────────────────────────
  // /publier?type=Terrain opens the form on a plot (the "Publier mon terrain" button of an empty /terrains).
  const askedType = new URLSearchParams(useSearch()).get("type") ?? "";
  const [type, setType] = useState<string>(isLandType(askedType) && PROPERTY_TYPES.includes(askedType) ? askedType : "Appartement");
  const [transaction, setTransaction] = useState<"Vente" | "Location">("Vente");
  // City and quartier come from the places reference; text it does not know is kept and flagged for review.
  const [villeV, setVilleV] = useState<PlaceValue>(EMPTY_PLACE);
  const [quartierV, setQuartierV] = useState<PlaceValue>(EMPTY_PLACE);
  const ville = villeV.place?.name ?? villeV.text;
  const quartier = quartierV.place?.name ?? quartierV.text;
  const [prix, setPrix] = useState("");
  const [surface, setSurface] = useState("");
  const [chambres, setChambres] = useState<number>(0);
  const [salons, setSalons] = useState<number>(0);
  const [sdb, setSdb] = useState<number>(0);
  const [meuble, setMeuble] = useState(false);
  const [description, setDescription] = useState("");
  const [features, setFeatures] = useState<string[]>([]);
  // A plot (Terrain, Terrain industriel) has its own fields: no rooms, bathrooms or furnishing (ADR-049).
  const [land, setLand] = useState<LandFormInput>(EMPTY_LAND_INPUT);
  const isLand = isLandType(type);

  // One slot (1 to 15) per photo; the preview is a local address.
  const [photos, setPhotos] = useState<{ slot: number; url: string; uploading?: boolean }[]>([]);
  const [uploadErrors, setUploadErrors] = useState<{ name: string; code: PhotoError }[]>([]);
  const [progress, setProgress] = useState({ done: 0, total: 0 });
  const photoSession = useRef(crypto.randomUUID());
  const usedSlots = useRef(new Set<number>());
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [vendeurPrenom, setVendeurPrenom] = useState("");
  const [vendeurNom, setVendeurNom] = useState("");
  const [vendeurEmail, setVendeurEmail] = useState("");
  const [vendeurTelephone, setVendeurTelephone] = useState("");
  const [vendeurMessage, setVendeurMessage] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // ── Helpers ────────────────────────────────────────────────────────────────
  const toggleFeature = (key: string) => {
    setFeatures((prev) => (prev.includes(key) ? prev.filter((f) => f !== key) : [...prev, key]));
  };

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const chosen = Array.from(files);
    if (fileInputRef.current) fileInputRef.current.value = ""; // same file can be retried
    const errors: { name: string; code: PhotoError }[] = [];
    const queue: { slot: number; file: File }[] = [];

    for (const file of chosen) {
      const problem = fileProblem(file);
      let slot = 1;
      while (usedSlots.current.has(slot)) slot++;
      if (problem) errors.push({ name: file.name, code: problem });
      else if (slot > MAX_PHOTOS) errors.push({ name: file.name, code: "limit" });
      else {
        usedSlots.current.add(slot);
        queue.push({ slot, file });
      }
    }
    setUploadErrors(errors);
    if (queue.length === 0) return;
    setPhotos((prev) => [
      ...prev,
      ...queue.map(({ slot }) => ({ slot, url: "", uploading: true })),
    ]);
    setProgress((p) => ({ done: p.done, total: p.total + queue.length }));

    await inParallel(
      queue.map(({ slot, file }) => async () => {
        try {
          const photo = await compressPhoto(file);
          await uploadSellerPhoto(photoSession.current, slot, photo);
          const url = URL.createObjectURL(photo);
          setPhotos((prev) => prev.map((p) => (p.slot === slot ? { slot, url } : p)));
        } catch (err) {
          usedSlots.current.delete(slot);
          setPhotos((prev) => prev.filter((p) => p.slot !== slot));
          const code = err instanceof PhotoUploadError ? err.code : "network";
          setUploadErrors((prev) => [...prev, { name: file.name, code }]);
        }
        setProgress((p) =>
          p.done + 1 >= p.total ? { done: 0, total: 0 } : { done: p.done + 1, total: p.total }
        );
      })
    );
  };

  const removePhoto = (slot: number) => {
    usedSlots.current.delete(slot);
    setPhotos((prev) => prev.filter((p) => p.slot !== slot));
  };

  const isValid = (): string | null => {
    if (!ville.trim()) return t("publier.err_city");
    if (isLand) {
      const r = buildLandSubmission(land);
      if (!r.ok) {
        if (r.problem === "surface") return land.mode === "per_m2" && land.surface.trim() === "" ? t("land.form.err_per_m2") : t("land.form.err_surface");
        if (r.problem === "price") return t("publier.err_price");
        return r.problem === "use" ? t("land.form.err_use") : t("land.form.err_legal");
      }
    } else {
      if (!prix || Number(prix) <= 0) return t("publier.err_price");
      if (!surface || Number(surface) <= 0) return t("publier.err_surface");
    }
    if (!description.trim() || description.trim().length < 30) return t("publier.err_description");
    if (!vendeurPrenom.trim() || !vendeurNom.trim()) return t("publier.err_name");
    if (!/^\S+@\S+\.\S+$/.test(vendeurEmail)) return t("publier.err_email");
    if (!/^[+\d][\d\s-]{6,}$/.test(vendeurTelephone)) return t("publier.err_phone");
    if (photos.some((p) => p.uploading)) return t("publier.err_uploading");
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const validationError = isValid();
    if (validationError) {
      setSubmitError(validationError);
      return;
    }

    setSubmitting(true);
    const plot = isLand ? buildLandSubmission(land) : null;
    const payload: ParticulierSubmission = {
      type,
      transaction: isLand ? "Vente" : transaction,
      ville: ville.trim(),
      quartier: quartier.trim() || undefined,
      // A plot: the surface is in m² and the price is the TOTAL, whatever unit and mode were typed.
      prix: plot?.ok ? plot.fields.prix : Number(prix),
      surface: plot?.ok ? plot.fields.surface : Number(surface),
      ...(plot?.ok
        ? landFactsOf(plot.fields)
        : {
            chambres: chambres > 0 ? chambres : undefined,
            salles_de_bains: sdb > 0 ? sdb : undefined,
            salons: salons > 0 ? salons : undefined,
            meuble: meuble || undefined,
          }),
      description: description.trim(),
      features: !isLand && features.length ? features : undefined,
      photo_session: photoSession.current,
      photo_slots: photos.filter((p) => !!p.url).map((p) => p.slot),
      vendeur_nom: vendeurNom.trim(),
      vendeur_prenom: vendeurPrenom.trim(),
      vendeur_email: vendeurEmail.trim(),
      vendeur_telephone: vendeurTelephone.trim(),
      vendeur_message: vendeurMessage.trim() || undefined,
    };

    try {
      await submitParticulierProperty(payload);
      flagFreePlaces("publier", [
        { field: "city", value: villeV },
        { field: "quartier", value: quartierV, city: villeV.place },
      ]);
      setSuccess(true);
      // Scroll up so the user sees the confirmation
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      // A network failure is a TypeError with a browser message: not for display.
      setSubmitError(
        err instanceof Error && !(err instanceof TypeError)
          ? `${t("publier.err_submit_prefix")} ${err.message}`
          : t("publier.err_submit_generic")
      );
    } finally {
      setSubmitting(false);
    }
  };

  // ── UI ─────────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen flex flex-col bg-background">
      <Navbar theme={success ? "light" : "dark"} />

      {/* Hero */}
      {!success && (
        <section className="relative pt-32 pb-12 md:pt-40 md:pb-16 bg-gradient-to-br from-primary via-primary to-primary/80 text-white overflow-hidden">
          <div className="absolute inset-0 opacity-10 bg-[radial-gradient(circle_at_20%_30%,white_0%,transparent_50%),radial-gradient(circle_at_80%_70%,white_0%,transparent_50%)]" />
          <div className="relative max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
            <div className="inline-flex items-center gap-2 bg-white/15 backdrop-blur-sm rounded-full px-4 py-1.5 text-xs font-semibold uppercase tracking-wide mb-5">
              <Sparkles size={14} />
              {t("publier.hero_badge")}
            </div>
            <h1 className="text-4xl md:text-6xl font-display font-bold leading-tight">
              {t("publier.hero_title")}
            </h1>
            <p className="text-lg md:text-xl mt-5 opacity-95 leading-relaxed max-w-2xl mx-auto">
              {t("publier.hero_subtitle")}
            </p>

            <div className="flex flex-wrap justify-center gap-2 mt-8">
              <Pill icon={<ShieldCheck size={14} />} label={t("publier.pill_validation")} />
              <Pill icon={<Clock size={14} />} label={t("publier.pill_24h")} />
              <Pill icon={<CheckCircle2 size={14} />} label={t("publier.pill_free")} />
            </div>
          </div>
        </section>
      )}

      <section className={`flex-1 py-10 md:py-16 ${success ? "!pt-28" : ""}`}>
        <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
          <AnimatePresence mode="wait">
            {success ? (
              <SuccessAnchor key="success">
                <SuccessState key="success" onPublishAnother={() => location.reload()} />
              </SuccessAnchor>
            ) : (
              <motion.form
                key="form"
                onSubmit={handleSubmit}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.25 }}
                className="bg-card border border-border rounded-3xl p-6 md:p-10 shadow-sm space-y-10"
              >
                {/* ── Section 1: votre bien ──────────────────────────── */}
                <FormSection
                  number={1}
                  title={t("publier.section1_title")}
                  subtitle={t("publier.section1_subtitle")}
                >
                  {/* Transaction */}
                  <Field label={t("publier.you_want")}>
                    <div className="flex gap-2">
                      {[
                        { label: t("publier.sell"), value: "Vente" as const },
                        { label: t("publier.rent_out"), value: "Location" as const },
                      ]
                        // Land is published for sale only.
                        .filter((opt) => !isLand || opt.value === "Vente")
                        .map((opt) => (
                        <button
                          type="button"
                          key={opt.value}
                          onClick={() => setTransaction(opt.value)}
                          className={`flex-1 py-3 rounded-xl text-sm font-semibold transition-colors ${
                            (isLand ? "Vente" : transaction) === opt.value
                              ? "bg-primary text-white"
                              : "bg-muted text-muted-foreground hover:bg-muted/80"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </Field>

                  <Field label={t("publier.type")} icon={<HomeIcon size={16} />}>
                    <select
                      value={type}
                      onChange={(e) => {
                        setType(e.target.value);
                        if (isLandType(e.target.value)) setTransaction("Vente");
                      }}
                      className="w-full px-3 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm font-medium transition-all"
                    >
                      {PROPERTY_TYPES.map((type) => (
                        <option key={type} value={type}>
                          {t(`types.${type}`, { defaultValue: type })}
                        </option>
                      ))}
                    </select>
                  </Field>

                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={t("publier.city")} required icon={<MapPin size={16} />}>
                      <PlaceSearch
                        mode="city"
                        allowFree
                        showCounts={false}
                        value={villeV}
                        onChange={(next) => {
                          setVilleV(next);
                          // Another city: the quartier picked for the old one no longer applies.
                          if (next.place?.slug !== villeV.place?.slug && quartierV.place)
                            setQuartierV(EMPTY_PLACE);
                        }}
                        placeholder={t("publier.city_placeholder")}
                      />
                    </Field>
                    <Field label={t("publier.neighborhood_optional")}>
                      <PlaceSearch
                        mode="quartier"
                        city={villeV.place}
                        allowFree
                        showCounts={false}
                        value={quartierV}
                        onChange={setQuartierV}
                        placeholder={t("publier.neighborhood_placeholder")}
                      />
                    </Field>
                  </div>

                  {isLand && <LandPublishFields value={land} onChange={setLand} city={ville} />}

                  {!isLand && (
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field
                      label={
                        transaction === "Location"
                          ? t("publier.price_rent")
                          : t("publier.price_sale")
                      }
                      required
                      icon={<Banknote size={16} />}
                    >
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={prix}
                        onChange={setPrix}
                        placeholder={
                          transaction === "Location"
                            ? t("publier.price_placeholder_rent")
                            : t("publier.price_placeholder_sale")
                        }
                      />
                    </Field>
                    <Field label={t("publier.surface")} required icon={<Square size={16} />}>
                      <Input
                        type="number"
                        inputMode="numeric"
                        value={surface}
                        onChange={setSurface}
                        placeholder={t("publier.surface_placeholder")}
                      />
                    </Field>
                  </div>
                  )}

                  {!isLand && (
                  <div className="grid grid-cols-3 gap-4">
                    <Field label={t("publier.bedrooms")} icon={<Bed size={16} />}>
                      <NumberStepper value={chambres} onChange={setChambres} />
                    </Field>
                    <Field label={t("publier.salons")} icon={<Sofa size={16} />}>
                      <NumberStepper value={salons} onChange={setSalons} />
                    </Field>
                    <Field label={t("publier.bathrooms")} icon={<Bath size={16} />}>
                      <NumberStepper value={sdb} onChange={setSdb} />
                    </Field>
                  </div>
                  )}

                  {!isLand && transaction === "Location" && (
                    <div className="flex items-center gap-3">
                      <input
                        id="meuble"
                        type="checkbox"
                        checked={meuble}
                        onChange={(e) => setMeuble(e.target.checked)}
                        className="w-4 h-4 accent-primary"
                      />
                      <label htmlFor="meuble" className="text-sm font-medium">
                        {t("publier.furnished_property")}
                      </label>
                    </div>
                  )}

                  {!isLand && (
                  <Field label={t("publier.features_optional")}>
                    <div className="flex flex-wrap gap-2">
                      {FEATURES_LIST.map((f) => {
                        const active = features.includes(f.value);
                        return (
                          <button
                            type="button"
                            key={f.value}
                            onClick={() => toggleFeature(f.value)}
                            className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                              active
                                ? "bg-primary text-white"
                                : "bg-muted text-muted-foreground hover:bg-muted/80"
                            }`}
                          >
                            {t(f.labelKey)}
                          </button>
                        );
                      })}
                    </div>
                  </Field>
                  )}

                  <Field label={t("publier.description")} required>
                    <textarea
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder={t("publier.description_placeholder")}
                      aria-label={t("publier.description")}
                      rows={5}
                      className="w-full px-3 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm transition-all resize-none"
                    />
                    <p className="text-[11px] text-muted-foreground mt-1">
                      {t("publier.description_counter", { count: description.trim().length })}
                    </p>
                  </Field>
                </FormSection>

                {/* ── Section 2: photos ─────────────────────────────── */}
                <FormSection
                  number={2}
                  title={t("publier.section2_title")}
                  subtitle={t("publier.section2_subtitle")}
                >
                  <div>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept={PHOTO_TYPES.join(",")}
                      multiple
                      onChange={(e) => handleFiles(e.target.files)}
                      className="hidden"
                    />

                    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
                      {photos.map((p, i) => (
                        <div
                          key={p.slot}
                          className="relative aspect-square rounded-xl overflow-hidden bg-muted border border-border group"
                        >
                          {p.uploading || !p.url ? (
                            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground">
                              <Loader2 size={24} className="animate-spin" />
                            </div>
                          ) : (
                            <>
                              <img
                                src={p.url}
                                alt={`Photo ${i + 1}`}
                                className="w-full h-full object-cover"
                              />
                              {i === 0 && (
                                <span className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded-full bg-primary text-white text-[10px] font-bold shadow">
                                  {t("publier.photo_principale")}
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={() => removePhoto(p.slot)}
                                className="absolute top-1.5 right-1.5 w-7 h-7 rounded-full bg-black/60 text-white flex items-center justify-center hover:bg-black/80 transition-colors sm:opacity-0 sm:group-hover:opacity-100"
                                aria-label={t("publier.photo_delete")}
                              >
                                <X size={14} />
                              </button>
                            </>
                          )}
                        </div>
                      ))}

                      {photos.length < MAX_PHOTOS && (
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="aspect-square rounded-xl border-2 border-dashed border-border hover:border-primary hover:bg-primary/5 text-muted-foreground hover:text-primary flex flex-col items-center justify-center gap-2 transition-colors"
                        >
                          <Upload size={20} />
                          <span className="text-xs font-semibold">{t("publier.photo_add")}</span>
                        </button>
                      )}
                    </div>

                    <p className="text-[11px] text-muted-foreground mt-3 flex items-center gap-1.5">
                      <Camera size={12} />
                      {t("publier.photo_hint", {
                        current: photos.filter((p) => !!p.url).length,
                        max: MAX_PHOTOS,
                      })}
                    </p>

                    {progress.total > 0 && (
                      <p className="mt-2 text-sm text-muted-foreground" role="status">
                        {t("publier.photo_progress", {
                          done: progress.done,
                          total: progress.total,
                        })}
                      </p>
                    )}
                    {uploadErrors.length > 0 && (
                      <ul className="mt-2 space-y-1 text-sm text-red-600" role="alert">
                        {uploadErrors.map((e, n) => (
                          <li key={n}>
                            {e.name} : {t(`publier.photo_err_${e.code}`)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </FormSection>

                {SERVICES_PRO_ENABLED && (
                  <Link
                    href="/services-pro"
                    className="inline-block -mt-7 py-1 text-sm text-muted-foreground underline hover:text-primary"
                  >
                    {t("publier.pro_link", "Améliorer mes photos (Service Pro)")}
                  </Link>
                )}

                {/* ── Section 3: vous ───────────────────────────────── */}
                <FormSection
                  number={3}
                  title={t("publier.section3_title")}
                  subtitle={t("publier.section3_subtitle")}
                >
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={t("publier.first_name")} required>
                      <Input
                        value={vendeurPrenom}
                        onChange={setVendeurPrenom}
                        placeholder={t("publier.first_name_placeholder")}
                      />
                    </Field>
                    <Field label={t("publier.last_name")} required>
                      <Input
                        value={vendeurNom}
                        onChange={setVendeurNom}
                        placeholder={t("publier.last_name_placeholder")}
                      />
                    </Field>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <Field label={t("publier.email")} required>
                      <Input
                        type="email"
                        value={vendeurEmail}
                        onChange={setVendeurEmail}
                        placeholder={t("publier.email_placeholder")}
                      />
                    </Field>
                    <Field label={t("publier.phone")} required icon={<Phone size={16} />}>
                      <Input
                        type="tel"
                        value={vendeurTelephone}
                        onChange={setVendeurTelephone}
                        placeholder={t("publier.phone_placeholder")}
                      />
                    </Field>
                  </div>

                  <Field label={t("publier.message_optional")}>
                    <textarea
                      value={vendeurMessage}
                      onChange={(e) => setVendeurMessage(e.target.value)}
                      placeholder={t("publier.message_placeholder")}
                      rows={3}
                      className="w-full px-3 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm transition-all resize-none"
                    />
                  </Field>
                </FormSection>

                {/* Submit */}
                {submitError && (
                  <div className="rounded-xl bg-destructive/5 border border-destructive/30 p-4 flex items-start gap-2 text-sm text-destructive">
                    <AlertCircle size={16} className="shrink-0 mt-0.5" />
                    {submitError}
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:justify-between pt-2 border-t border-border/50">
                  <p className="text-xs text-muted-foreground max-w-md">{t("publier.consent")}</p>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="inline-flex items-center justify-center gap-2 px-7 py-3.5 rounded-[6px] font-bold bg-primary text-white shadow-lg shadow-black/5 hover:shadow-xl hover:shadow-black/5 hover:-translate-y-0.5 transition-all disabled:opacity-60 disabled:cursor-not-allowed disabled:hover:translate-y-0"
                  >
                    {submitting ? (
                      <>
                        <Loader2 size={18} className="animate-spin" />
                        {t("publier.submitting")}
                      </>
                    ) : (
                      <>
                        {t("publier.submit")}
                        <ArrowRight size={18} />
                      </>
                    )}
                  </button>
                </div>

                {/* WhatsApp fallback */}
                <div className="text-center pt-2">
                  <p className="text-xs text-muted-foreground">
                    {t("publier.whatsapp_prefix")}{" "}
                    <a
                      href={whatsappVendre}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-primary font-semibold hover:underline"
                    >
                      {t("publier.whatsapp_link")}
                    </a>
                  </p>
                </div>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </section>

      <Footer />
    </div>
  );
}

/* ────────────────────────────────────────────────────────────────────────────
 * Sub-components
 * ────────────────────────────────────────────────────────────────────────── */

function Pill({ icon, label }: { icon: React.ReactNode; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 bg-white/15 backdrop-blur-sm rounded-full px-3 py-1.5 text-xs font-semibold">
      {icon}
      {label}
    </span>
  );
}

/** The fields of a plot on the public form. Surface in m² or hectares, price as a total or per m² (both shown); the total and the m² are what is sent. */
function LandPublishFields({ value, onChange, city }: { value: LandFormInput; onChange: (v: LandFormInput) => void; city: string }) {
  const { t } = useTranslation();
  const set = <K extends keyof LandFormInput>(k: K, v: LandFormInput[K]) => onChange({ ...value, [k]: v });
  const m2 = surfaceToM2(value.surface, value.unit);
  const total = priceToTotal(value.price, value.mode, m2);
  const per = pricePerM2(total, m2);
  const warnings = landWarnings({ surfaceM2: m2, totalMad: total, city, use: value.use });
  const nf = (n: number) => n.toLocaleString("fr-FR");
  const seg = (active: boolean) =>
    `flex-1 py-2.5 rounded-xl text-sm font-semibold transition-colors ${active ? "bg-primary text-white" : "bg-muted text-muted-foreground hover:bg-muted/80"}`;
  const select = "w-full px-3 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm font-medium transition-all";
  const yesNo = (k: "water" | "electricity" | "sewer" | "avna", label: string) => (
    <Field label={label}>
      <select value={value[k]} onChange={(e) => set(k, e.target.value as TriState)} className={select}>
        <option value="">{t("land.form.optional")}</option>
        <option value="yes">{t("land.yes")}</option>
        <option value="no">{t("land.no")}</option>
      </select>
    </Field>
  );
  return (
    <div className="space-y-5" data-testid="land-fields">
      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("land.form.surface")} required icon={<Square size={16} />}>
          <Input inputMode="decimal" value={value.surface} onChange={(v) => set("surface", v)} placeholder={value.unit === "ha" ? "2,5" : "500"} />
        </Field>
        <Field label={t("land.form.unit_label")}>
          <div role="group" aria-label={t("land.form.unit_label")} className="flex gap-2">
            <button type="button" aria-pressed={value.unit === "m2"} onClick={() => set("unit", "m2")} className={seg(value.unit === "m2")}>{t("land.form.unit_m2")}</button>
            <button type="button" aria-pressed={value.unit === "ha"} onClick={() => set("unit", "ha")} className={seg(value.unit === "ha")}>{t("land.form.unit_ha")}</button>
          </div>
        </Field>
      </div>
      {m2 !== null && value.unit === "ha" && <p className="text-xs text-muted-foreground -mt-3">{t("land.form.surface_shown", { m2: nf(m2) })}</p>}

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("land.form.price")} required icon={<Banknote size={16} />}>
          <Input inputMode="decimal" value={value.price} onChange={(v) => set("price", v)} placeholder={value.mode === "per_m2" ? "3 000" : "2 500 000"} />
        </Field>
        <Field label={t("land.form.mode_label")}>
          <div role="group" aria-label={t("land.form.mode_label")} className="flex gap-2">
            <button type="button" aria-pressed={value.mode === "total"} onClick={() => set("mode", "total")} className={seg(value.mode === "total")}>{t("land.form.mode_total")}</button>
            <button type="button" aria-pressed={value.mode === "per_m2"} onClick={() => set("mode", "per_m2")} className={seg(value.mode === "per_m2")}>{t("land.form.mode_m2")}</button>
          </div>
        </Field>
      </div>
      {total !== null && (
        <p className="text-sm font-semibold text-foreground -mt-3" data-testid="land-price-shown">
          {t("land.form.total_shown", { total: nf(total) })}{per !== null ? ` · ${t("land.form.per_m2_shown", { value: nf(per) })}` : ""}
        </p>
      )}
      {warnings.map((w) => {
        const missing = LAND_MISSING_CODES.includes(w);
        return (
          <p
            key={w}
            role="status"
            data-severity={missing ? "missing" : "warning"}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${missing ? "border-red-300 bg-red-50 text-red-900" : "border-amber-300 bg-amber-50 text-amber-900"}`}
          >
            <AlertCircle size={16} className="mt-0.5 shrink-0" />
            <span>
              {missing && <strong>{t("land.form.missing_prefix")} </strong>}
              {w === "surface_small" ? t("land.form.warn_surface_small") : w === "price_missing" ? t("land.form.warn_price_missing") : t("land.form.warn_price_low")}
            </span>
          </p>
        );
      })}

      <div className="grid sm:grid-cols-2 gap-4">
        <Field label={t("land.form.use")} required>
          <select value={value.use} onChange={(e) => set("use", e.target.value)} className={select}>
            <option value="">{t("land.form.choose")}</option>
            {LAND_USE_KEYS.map((u) => <option key={u} value={u}>{t(`land.use.${u}`)}</option>)}
          </select>
        </Field>
        <Field label={t("land.form.legal")} required>
          <select value={value.legal} onChange={(e) => set("legal", e.target.value)} className={select}>
            <option value="">{t("land.form.choose")}</option>
            {LAND_LEGAL_KEYS.map((l) => <option key={l} value={l}>{t(`land.legal.${l}`)}</option>)}
          </select>
        </Field>
      </div>

      <div className="grid sm:grid-cols-3 gap-4">
        <Field label={t("land.form.height")}><Input inputMode="numeric" value={value.maxFloors} onChange={(v) => set("maxFloors", v)} placeholder="4" /></Field>
        <Field label={t("land.form.cos")}><Input inputMode="decimal" value={value.cos} onChange={(v) => set("cos", v)} placeholder="2,5" /></Field>
        <Field label={t("land.form.ces")}><Input inputMode="decimal" value={value.ces} onChange={(v) => set("ces", v)} placeholder="0,6" /></Field>
        <Field label={t("land.form.frontage")}><Input inputMode="decimal" value={value.frontage} onChange={(v) => set("frontage", v)} placeholder="20" /></Field>
        <Field label={t("land.form.facades")}><Input inputMode="numeric" value={value.facades} onChange={(v) => set("facades", v)} placeholder="2" /></Field>
        <Field label={t("land.form.road")}><Input inputMode="decimal" value={value.road} onChange={(v) => set("road", v)} placeholder="12" /></Field>
      </div>
      <p className="text-[11px] text-muted-foreground -mt-3">{t("land.form.height_hint")}</p>

      <div className="grid sm:grid-cols-3 gap-4">
        {yesNo("water", t("land.form.water"))}
        {yesNo("electricity", t("land.form.electricity"))}
        {yesNo("sewer", t("land.form.sewer"))}
      </div>
      {value.use === "agricole" && <div className="grid sm:grid-cols-2 gap-4">{yesNo("avna", t("land.form.avna"))}</div>}
    </div>
  );
}

function FormSection({
  number,
  title,
  subtitle,
  children,
}: {
  number: number;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-5">
      <header className="flex items-start gap-3">
        <span className="w-8 h-8 rounded-full bg-primary text-white text-sm font-bold flex items-center justify-center shrink-0">
          {number}
        </span>
        <div>
          <h2 className="text-xl font-display font-bold text-foreground leading-tight">{title}</h2>
          {subtitle && <p className="text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
        </div>
      </header>
      <div className="space-y-5 pl-0 sm:pl-11">{children}</div>
    </section>
  );
}

function Field({
  label,
  required,
  icon,
  children,
}: {
  label: string;
  required?: boolean;
  icon?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { htmlFor, control } = useFieldControl(children, [Input]);
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1.5 text-sm font-semibold text-foreground/85 mb-1.5"
      >
        {icon && <span className="text-primary/70">{icon}</span>}
        {label}
        {required && <span className="text-destructive">*</span>}
      </label>
      {control}
    </div>
  );
}

function Input({
  id,
  value,
  onChange,
  placeholder,
  type = "text",
  inputMode,
}: {
  id?: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  inputMode?: "text" | "numeric" | "decimal" | "tel" | "email";
}) {
  return (
    <input
      id={id}
      type={type}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      inputMode={inputMode}
      className="w-full px-3 py-3 rounded-xl bg-muted/50 border border-border focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary text-sm font-medium transition-all"
    />
  );
}

function NumberStepper({
  value,
  onChange,
  max = 20,
}: {
  value: number;
  onChange: (v: number) => void;
  max?: number;
}) {
  return (
    <div className="flex items-stretch rounded-xl border border-border overflow-hidden bg-muted/40">
      <button
        type="button"
        onClick={() => onChange(Math.max(0, value - 1))}
        className="px-3 text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
      >
        −
      </button>
      <input
        type="number"
        value={value}
        min={0}
        max={max}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(0, n)));
        }}
        className="flex-1 bg-transparent text-center text-sm font-bold tabular-nums focus:outline-none"
      />
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + 1))}
        className="px-3 text-muted-foreground hover:text-primary hover:bg-primary/5 transition-colors"
      >
        +
      </button>
    </div>
  );
}

function SuccessState({ onPublishAnother }: { onPublishAnother: () => void }) {
  const { t } = useTranslation();
  return (
    <motion.div
      key="success"
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.25 }}
      className="bg-card border border-border rounded-3xl p-10 md:p-14 text-center shadow-sm"
    >
      <div className="w-20 h-20 mx-auto rounded-full bg-primary/10 flex items-center justify-center text-primary mb-6">
        <CheckCircle2 size={40} />
      </div>
      <h2 className="text-3xl md:text-4xl font-display font-bold text-foreground">
        {t("publier.success_title")}
      </h2>
      <p className="text-lg text-muted-foreground mt-4 max-w-xl mx-auto leading-relaxed">
        {t("publier.success_body_part1")} <strong>{t("publier.success_body_part2")}</strong>{" "}
        {t("publier.success_body_part3")}
      </p>
      <p className="text-sm text-muted-foreground mt-3">
        {t("publier.success_question")}{" "}
        <a
          href={whatsappVendre}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary font-semibold hover:underline"
        >
          {t("publier.success_whatsapp")}
        </a>
      </p>

      {SERVICES_PRO_ENABLED && (
        <p className="mt-4">
          <Link
            href="/services-pro"
            className="text-sm text-muted-foreground underline hover:text-primary"
          >
            {t("publier.pro_link", "Améliorer mes photos (Service Pro)")}
          </Link>
        </p>
      )}

      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mt-8">
        <Link
          href="/biens"
          className="px-6 py-3 rounded-full font-bold bg-primary text-white shadow-lg shadow-black/5 hover:shadow-xl hover:shadow-black/5 hover:-translate-y-0.5 transition-all flex items-center gap-2"
        >
          {t("publier.success_see_biens")}
          <ArrowRight size={18} />
        </Link>
        <button
          onClick={onPublishAnother}
          className="px-6 py-3 rounded-full font-bold border-2 border-foreground text-foreground hover:bg-foreground hover:text-background transition-colors"
        >
          {t("publier.success_publish_another")}
        </button>
      </div>
    </motion.div>
  );
}
