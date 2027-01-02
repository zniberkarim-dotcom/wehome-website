import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// A pop-up must fit the window: limited to the screen height, title and close button always visible, the content scrolls INSIDE,
// the send button stays reachable. The real measure (1536x665, 375x667, 375x400, in a browser, without sending any form) is
// `node scripts/check-modals.mjs <site url>`; these tests keep the structure that measure depends on from being undone by accident.
const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("the partner-bank form (financement) fits the screen", () => {
  const src = read("./financement.tsx");
  const modal = src.slice(
    src.indexOf("function FinancementLeadModal"),
    src.indexOf("function ModalField")
  );
  const card = modal.slice(
    modal.indexOf('data-modal="financement"'),
    modal.indexOf("data-modal-close")
  );

  it("the card is limited to the height of the screen and does not scroll as a whole", () => {
    expect(card).toMatch(/max-h-\[calc\(100dvh-[\d.]+rem\)\]/);
    expect(card).toContain("flex-col");
    expect(card).toContain("overflow-hidden");
    expect(card).not.toMatch(/overflow-y-auto/);
  });
  it("the close button is in the card, not in the scrolling part", () => {
    expect(modal).toContain("data-modal-close");
    expect(modal.indexOf("data-modal-close")).toBeLessThan(modal.indexOf("data-modal-scroll"));
  });
  it("the title never scrolls, the fields scroll inside, the send button sits in a footer that never scrolls", () => {
    const header = modal.slice(
      modal.indexOf('id="financement-modal-title"') - 500,
      modal.indexOf('id="financement-modal-title"')
    );
    expect(header).toContain("shrink-0");
    const scroller = modal.slice(
      modal.indexOf("data-modal-scroll"),
      modal.indexOf("data-modal-scroll") + 200
    );
    expect(scroller).toContain("overflow-y-auto");
    expect(scroller).toContain("min-h-0");
    const footerAt = modal.indexOf("Sticky footer");
    expect(footerAt).toBeGreaterThan(modal.indexOf("data-modal-scroll"));
    expect(modal.slice(footerAt, footerAt + 400)).toContain("shrink-0");
    expect(modal.indexOf('type="submit"')).toBeGreaterThan(footerAt);
  });
  it("Escape and a click outside close it", () => {
    expect(modal).toMatch(/e\.key === "Escape"\) onClose\(\)/);
    expect(modal).toContain('addEventListener("keydown"');
    expect(modal).toContain('removeEventListener("keydown"');
    expect(modal).toMatch(/onClick=\{onClose\}\s*>\s*<motion\.div/); // the backdrop
    expect(modal).toContain("e.stopPropagation()"); // a click inside does not close
  });
  it("it is announced as a dialog", () => {
    expect(modal).toContain('role="dialog"');
    expect(modal).toContain('aria-modal="true"');
    expect(modal).toContain('aria-labelledby="financement-modal-title"');
  });
});

describe("the mobile filters keep their close button in place", () => {
  const src = read("./biens.tsx");
  const open = src.indexOf("<SheetContent");
  const tag = src.slice(open, src.indexOf(">", open));
  it("the panel itself does not scroll (the close button used to scroll away with the filters); an inner part does", () => {
    expect(tag).toContain("overflow-hidden");
    expect(tag).not.toContain("overflow-y-auto");
    const inner = src.slice(
      src.indexOf("data-modal-scroll", open),
      src.indexOf("<FilterPanel", open)
    );
    expect(inner).toContain("overflow-y-auto");
  });
});

describe("the other pop-ups keep their structure", () => {
  it("the visit request: limited height, the form scrolls inside, the send button in a footer that stays", () => {
    const src = read("../components/biens/VisitDialog.tsx");
    expect(src).toContain("flex min-h-0 flex-1 flex-col");
    expect(src).toContain("Sticky footer: the button never leaves the screen");
    expect(read("../components/ui/dialog.tsx")).toContain("max-h-[calc(100dvh-1rem)]");
  });
  it("the photo viewer is a full-screen column with its own close button", () => {
    const src = read("./bien.tsx");
    expect(src).toContain('className="fixed inset-0 z-[100] bg-black flex flex-col"');
    expect(src).toContain("setFullscreen(false)");
  });
  it("the menu is one screen high and only its links scroll", () => {
    const menu = read("../components/layout/SiteMenu.tsx");
    expect(menu).toContain("fixed inset-0");
    expect(menu).toMatch(/min-h-0 flex-1[^"]*overflow-y-auto/);
  });
});

describe("the browser check exists and covers the three sizes", () => {
  const script = read("../../scripts/check-modals.mjs");
  it.each(["1536, 665", "375, 667", "375, 400"])("measures %s", (s) =>
    expect(script).toContain(`[${s}]`)
  );
  it("never sends a form", () => {
    expect(script).toContain('["GET", "HEAD", "OPTIONS"]');
    expect(script).toContain("r.abort()");
  });
});
