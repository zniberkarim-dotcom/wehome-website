import { useConsentTexts } from "@/lib/consentTexts";

/** Under a lead form: who receives the details, and the separate, unticked financing box (CRM ADR-043). */
export function LeadFormNotice({
  variant = "listing",
  financing,
  onFinancing,
}: {
  /** listing: the details go to the listing's agent and WeHome; wehome: to WeHome only (forms that are not about one listing). */
  variant?: "listing" | "wehome";
  financing?: boolean;
  onFinancing?: (v: boolean) => void;
}) {
  const { text } = useConsentTexts();
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{variant === "wehome" ? text.transparency_wehome : text.transparency_listing}</p>
      {onFinancing && (
        <label className="flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
          <input
            type="checkbox"
            checked={financing === true}
            onChange={(e) => onFinancing(e.target.checked)}
            className="mt-0 h-6 w-6 shrink-0 accent-primary"
          />
          <span>{text.financing}</span>
        </label>
      )}
    </div>
  );
}
