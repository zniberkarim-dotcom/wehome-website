import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import "@/lib/i18n";
import { MobileContactBar } from "./MobileContactBar";

const render = (hidden = false) =>
  renderToStaticMarkup(
    <MobileContactBar whatsappUrl="https://wa.me/212653535156?text=Bonjour" onVisit={() => {}} hidden={hidden} />
  );

describe("MobileContactBar", () => {
  it("offers WhatsApp, Appeler and Demander une visite", () => {
    const html = render();
    expect(html).toContain('href="https://wa.me/212653535156?text=Bonjour"');
    expect(html).toContain('href="tel:+212653535156"');
    expect(html).toContain("WhatsApp");
    expect(html).toContain("Appeler");
    expect(html).toContain("Demander une visite");
  });

  it("is phones only and clears the iPhone home indicator", () => {
    const html = render();
    expect(html).toContain("lg:hidden");
    expect(html).toContain("env(safe-area-inset-bottom)");
  });

  it("steps aside while a dialog is open but keeps the spacer", () => {
    const html = render(true);
    expect(html).not.toContain("<nav");
    expect(html).toContain("h-[calc(4.25rem+env(safe-area-inset-bottom))]");
  });
});
