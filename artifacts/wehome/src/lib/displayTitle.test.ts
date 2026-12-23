import { describe, expect, it } from "vitest";
import { displayTitle } from "./displayTitle";

describe("displayTitle", () => {
  it("keeps a real title", () =>
    expect(displayTitle({ title: "  Belle villa ", type: "Villa" })).toBe("Belle villa"));
  it("builds type à quartier, ville when the title is empty", () => {
    expect(
      displayTitle({ title: "", type: "Appartement", neighborhood: "Maârif", city: "Casablanca" })
    ).toBe("Appartement à Maârif, Casablanca");
    expect(displayTitle({ title: null, type: "Villa", city: "Rabat" })).toBe("Villa à Rabat");
  });
  it("never repeats a place and never shows an empty title", () => {
    expect(displayTitle({ type: "Villa", neighborhood: "Rabat", city: "Rabat" })).toBe(
      "Villa à Rabat"
    );
    expect(displayTitle({})).toBe("Bien");
    expect(displayTitle({ type: "Studio" })).toBe("Studio");
  });
});
