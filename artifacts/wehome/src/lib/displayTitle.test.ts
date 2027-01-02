import { describe, expect, it } from "vitest";
import { displayTitle, placeCaption } from "./displayTitle";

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

describe("placeCaption", () => {
  it("drops the short name of the city at the end of the quartier", () => {
    expect(placeCaption("Marina Casa", "Casablanca")).toBe("Marina");
    expect(placeCaption("Bd Anfa Casablanca", "Casablanca")).toBe("Bd Anfa");
  });
  it("leaves everything else as it is", () => {
    expect(placeCaption("Ain Diab", "Casablanca")).toBe("Ain Diab");
    expect(placeCaption("Casa", "Casablanca")).toBe("Casa");
    expect(placeCaption("Marina Casa", "Rabat")).toBe("Marina Casa");
    expect(placeCaption(null, "Casablanca")).toBe("");
    expect(placeCaption("  Bouskoura   VV ", "Casablanca")).toBe("Bouskoura VV");
  });
});
