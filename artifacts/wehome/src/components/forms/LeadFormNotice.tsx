import { FINANCING_LABEL, LEAD_TRANSPARENCY } from "@/lib/leadTransparency";

/** Under a lead form: who receives the details, and the separate, unticked financing box (CRM ADR-043). */
export function LeadFormNotice({
  text = LEAD_TRANSPARENCY,
  financing,
  onFinancing,
}: {
  text?: string;
  financing?: boolean;
  onFinancing?: (v: boolean) => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-xs text-muted-foreground">{text}</p>
      {onFinancing && (
        <label className="flex items-start gap-2.5 text-sm text-foreground/80 cursor-pointer">
          <input
            type="checkbox"
            checked={financing === true}
            onChange={(e) => onFinancing(e.target.checked)}
            className="mt-0.5 h-4 w-4 shrink-0 accent-primary"
          />
          <span>{FINANCING_LABEL}</span>
        </label>
      )}
    </div>
  );
}
