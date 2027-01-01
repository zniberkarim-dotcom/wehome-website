import { describe, expect, it } from "vitest";
import { notifyMeUrl, prefillPlaceKey, prefillSubject } from "./contactPrefill";

describe("notifyMeUrl", () => {
  it("opens the rent search for a rental page", () => {
    expect(notifyMeUrl("Location", "casablanca/maarif")).toBe(
      "/contact?sujet=louer&ville=casablanca%2Fmaarif"
    );
  });
  it("defaults to buying, and leaves the place out when there is none", () => {
    expect(notifyMeUrl(undefined, undefined)).toBe("/contact?sujet=acheter");
  });
});

describe("what the contact page reads back", () => {
  it("round-trips the link", () => {
    const search = notifyMeUrl("Vente", "casablanca/maarif").split("?")[1];
    expect(prefillSubject(search)).toBe("Acheter un bien");
    expect(prefillPlaceKey(search)).toBe("casablanca/maarif");
  });
  it("reads the agency subject (?sujet=agence)", () => {
    expect(prefillSubject("?sujet=agence")).toBe("Inscrire mon agence");
  });
  it("ignores anything else", () => {
    expect(prefillSubject("?sujet=hack")).toBeUndefined();
    expect(prefillPlaceKey("?ville=<script>")).toBeUndefined();
    expect(prefillPlaceKey("?ville=")).toBeUndefined();
  });
});
