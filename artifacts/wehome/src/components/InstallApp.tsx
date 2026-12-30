import { Download, Share } from "lucide-react";
import { useTranslation } from "react-i18next";
import { cn } from "@/lib/utils";
import { install, useInstallState } from "@/pwa/pwa";

/** "Install the app" where the browser allows it; a one-line hint on iPhone. */
export function InstallApp({ className }: { className?: string }) {
  const { t } = useTranslation();
  const state = useInstallState();
  if (state === "none") return null;
  if (state === "ios-hint") {
    return (
      <p className={cn("flex items-center gap-2 text-sm", className)}>
        <Share size={15} className="shrink-0" />
        {t("pwa.ios_hint", "Touchez Partager, puis Sur l'écran d'accueil")}
      </p>
    );
  }
  return (
    <button
      type="button"
      onClick={() => void install()}
      className={cn("flex items-center gap-2 py-1 text-sm font-medium hover:text-primary", className)}
    >
      <Download size={15} className="shrink-0" />
      {t("pwa.install", "Installer l'application")}
    </button>
  );
}
