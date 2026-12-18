import { describe, expect, it } from "vitest";
import { safeRedirectPath } from "./safe-redirect";

describe("safeRedirectPath", () => {
  it("keeps local paths with query strings", () => {
    expect(safeRedirectPath("/checkout")).toBe("/checkout");
    expect(safeRedirectPath("/product/x?ref=1#a")).toBe("/product/x?ref=1#a");
  });

  it.each([
    "//evil.example",
    "/\\evil.example",
    "/\t/evil.example",
    "https://evil.example",
    "javascript:alert(1)",
    "evil.example",
    "",
    "/admin",
    "/admin/orders",
  ])("falls back for %j", (bad) => {
    expect(safeRedirectPath(bad)).toBe("/account");
  });

  it("falls back for non-strings", () => {
    expect(safeRedirectPath(null)).toBe("/account");
  });
});
