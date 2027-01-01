import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { formLimitMessage, isFormLimitError } from "./formLimit";
import { CENTRAL_PHONE_LABEL } from "./contact";
import { BUYER_ALERT_CONFIRM_NOTE, BUYER_ALERT_WORDING_VERSION } from "./buyerAlertConsent";

const read = (f: string) => readFileSync(new URL(f, import.meta.url), "utf8");

describe("form limit message", () => {
  it("recognises the database limit, and only it", () => {
    expect(isFormLimitError({ code: "54000", message: "too_many_requests" })).toBe(true);
    expect(isFormLimitError({ message: "too_many_requests" })).toBe(true);
    expect(isFormLimitError({ code: "22023", message: "invalid_request" })).toBe(false);
    expect(isFormLimitError(new Error("network down"))).toBe(false);
    expect(isFormLimitError(null)).toBe(false);
  });
  it("is clear French with the WhatsApp number of the site", () => {
    const m = formLimitMessage();
    expect(m).toContain("WhatsApp");
    expect(m).toContain(CENTRAL_PHONE_LABEL);
    expect(m).toContain("réessayez");
  });
  it("every public form shows it when the limit is hit", () => {
    for (const page of [
      "bien",
      "contact",
      "estimer",
      "network",
      "partenaires",
      "financement",
      "weoffice",
      "services-pro",
    ]) {
      const src = read(`../pages/${page}.tsx`);
      expect(src, page).toContain("isFormLimitError(err)");
      expect(src, page).toContain("formLimitMessage()");
    }
  });
});

describe("consent wording after the double opt-in", () => {
  it("tells the visitor a confirmation e-mail follows, and the wording version moved", () => {
    expect(BUYER_ALERT_CONFIRM_NOTE).toContain("e-mail de confirmation");
    expect(BUYER_ALERT_WORDING_VERSION).toBe("v2-2027-01");
    expect(BUYER_ALERT_WORDING_VERSION).toMatch(/^[a-z0-9._-]{1,40}$/);
    expect(read("../pages/contact.tsx")).toContain("{consent.text.alert_confirm}");
    expect(read("../pages/bien.tsx")).toContain("{consent.text.alert_confirm}");
  });
});
