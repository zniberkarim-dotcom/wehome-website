import { describe, expect, it } from "vitest";
import { verifiedSalesLabel } from "./verifiedSales";

describe("verified sales label", () => {
  it("shows nothing at zero or when the column is absent", () => {
    expect(verifiedSalesLabel(0)).toBeNull();
    expect(verifiedSalesLabel(null)).toBeNull();
    expect(verifiedSalesLabel(undefined)).toBeNull();
  });
  it("says one or many", () => {
    expect(verifiedSalesLabel(1)).toBe("1 vente vérifiée");
    expect(verifiedSalesLabel(4)).toBe("4 ventes vérifiées");
  });
});
