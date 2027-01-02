import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// The visit window lives in its own component (shared by the listing page and the one-home-at-a-time view).
const bien = readFileSync("src/components/biens/VisitDialog.tsx", "utf8").replace(/\r\n/g, "\n");
const dialog = readFileSync("src/components/ui/dialog.tsx", "utf8");

describe("the visit-request modal keeps its button on screen", () => {
  it("the dialog is capped to the viewport and scrolls, for every modal of the site", () => {
    expect(dialog).toMatch(/max-h-\[calc\(100dvh-1rem\)\] overflow-y-auto/);
  });
  it("fields scroll inside the modal; the submit button lives in a footer outside the scroll area", () => {
    const form = bien.slice(
      bien.indexOf("<form onSubmit={handleRdvSubmit}"),
      bien.indexOf("</form>", bien.indexOf("<form onSubmit={handleRdvSubmit}"))
    );
    expect(form).toContain("overflow-y-auto");
    const scrollEnd = form.indexOf("Sticky footer");
    expect(scrollEnd).toBeGreaterThan(0);
    expect(form.indexOf('type="submit"')).toBeGreaterThan(scrollEnd);
    expect(form).toContain("bien.envoyer_la_demande");
    expect(form).toContain("safe-area-inset-bottom");
  });
});
