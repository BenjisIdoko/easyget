import { describe, expect, it } from "vitest";
import {
  validatePasswordChange,
  validateProfileInput,
  validateStoreSettingsInput,
} from "./profile-validation";

describe("validateProfileInput", () => {
  it("trims and accepts a valid profile", () => {
    const res = validateProfileInput({
      fullName: "  Ada Obi  ",
      phone: " 0801 234 5678 ",
      defaultAddress: " 12 Main Rd, Ushafa ",
      deliveryNotes: " Call at the gate ",
    });
    expect(res).toEqual({
      ok: true,
      data: {
        fullName: "Ada Obi",
        phone: "0801 234 5678",
        defaultAddress: "12 Main Rd, Ushafa",
        deliveryNotes: "Call at the gate",
      },
    });
  });

  it("allows optional fields to be empty when saving basic profile", () => {
    const res = validateProfileInput({
      fullName: "Ada Obi",
      phone: "",
      defaultAddress: "",
      deliveryNotes: "",
    });
    expect(res.ok).toBe(true);
  });

  it("rejects blank full name, invalid phone, or overly long address/notes", () => {
    expect(validateProfileInput({ fullName: "   ", phone: "", defaultAddress: "", deliveryNotes: "" }).ok).toBe(false);
    expect(validateProfileInput({ fullName: "Ada", phone: "123", defaultAddress: "", deliveryNotes: "" }).ok).toBe(false);
    expect(
      validateProfileInput({ fullName: "Ada", phone: "", defaultAddress: "x".repeat(301), deliveryNotes: "" }).ok
    ).toBe(false);
    expect(
      validateProfileInput({ fullName: "Ada", phone: "", defaultAddress: "", deliveryNotes: "x".repeat(501) }).ok
    ).toBe(false);
  });
});

describe("validatePasswordChange", () => {
  it("accepts matching passwords of 8+ characters", () => {
    expect(validatePasswordChange("secret123", "secret123")).toEqual({ ok: true, password: "secret123" });
  });

  it("rejects short or mismatched passwords", () => {
    expect(validatePasswordChange("short", "short").ok).toBe(false);
    expect(validatePasswordChange("secret123", "different1").ok).toBe(false);
    expect(validatePasswordChange("a".repeat(129), "a".repeat(129)).ok).toBe(false);
  });
});

describe("validateStoreSettingsInput", () => {
  it("validates store settings and strips non-digits from WhatsApp number", () => {
    const res = validateStoreSettingsInput({
      storeName: " EasyGet ",
      deliveryArea: " Ushafa ",
      deliveryFeeNaira: 1200,
      supportPhone: "+234 801 234 5678",
      supportWhatsapp: "+234-801-234-5678",
      businessHours: "Daily, 8am - 10pm",
    });
    expect(res).toEqual({
      ok: true,
      data: {
        storeName: "EasyGet",
        deliveryArea: "Ushafa",
        deliveryFeeNaira: 1200,
        supportPhone: "+234 801 234 5678",
        supportWhatsapp: "2348012345678",
        businessHours: "Daily, 8am - 10pm",
      },
    });
  });

  it("rejects empty store/area names or invalid delivery fee", () => {
    expect(
      validateStoreSettingsInput({
        storeName: "",
        deliveryArea: "Ushafa",
        deliveryFeeNaira: 1200,
        supportPhone: "",
        supportWhatsapp: "",
        businessHours: "",
      }).ok
    ).toBe(false);
    expect(
      validateStoreSettingsInput({
        storeName: "EasyGet",
        deliveryArea: "Ushafa",
        deliveryFeeNaira: -50,
        supportPhone: "",
        supportWhatsapp: "",
        businessHours: "",
      }).ok
    ).toBe(false);
  });
});
