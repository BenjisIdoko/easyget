export interface ProfileInput {
  fullName: string;
  phone: string;
  defaultAddress: string;
  deliveryNotes: string;
}

export function validateProfileInput(
  raw: ProfileInput
): { ok: true; data: ProfileInput } | { ok: false; error: string } {
  const fullName = raw.fullName.trim();
  const phone = raw.phone.trim();
  const defaultAddress = raw.defaultAddress.trim();
  const deliveryNotes = raw.deliveryNotes.trim();

  if (!fullName || fullName.length > 100) {
    return { ok: false, error: "Enter your full name (up to 100 characters)." };
  }
  if (phone && (phone.replace(/\D/g, "").length < 7 || phone.length > 30)) {
    return { ok: false, error: "Enter a valid phone number (at least 7 digits)." };
  }
  if (defaultAddress.length > 300) {
    return { ok: false, error: "Default delivery address can be up to 300 characters." };
  }
  if (deliveryNotes.length > 500) {
    return { ok: false, error: "Delivery notes can be up to 500 characters." };
  }

  return {
    ok: true,
    data: { fullName, phone, defaultAddress, deliveryNotes },
  };
}

export function validatePasswordChange(
  password: string,
  confirmPassword: string
): { ok: true; password: string } | { ok: false; error: string } {
  if (password.length < 8) {
    return { ok: false, error: "Password must be at least 8 characters." };
  }
  if (password.length > 128) {
    return { ok: false, error: "Password can be up to 128 characters." };
  }
  if (password !== confirmPassword) {
    return { ok: false, error: "Passwords do not match." };
  }
  return { ok: true, password };
}

export interface StoreSettingsInput {
  storeName: string;
  deliveryArea: string;
  deliveryFeeNaira: number;
  supportPhone: string;
  supportWhatsapp: string;
  businessHours: string;
}

export function validateStoreSettingsInput(
  raw: StoreSettingsInput
): { ok: true; data: StoreSettingsInput } | { ok: false; error: string } {
  const storeName = raw.storeName.trim();
  const deliveryArea = raw.deliveryArea.trim();
  const supportPhone = raw.supportPhone.trim();
  const supportWhatsapp = raw.supportWhatsapp.replace(/\D/g, "").slice(0, 20);
  const businessHours = raw.businessHours.trim();

  if (!storeName || storeName.length > 80) {
    return { ok: false, error: "Enter a store name (up to 80 characters)." };
  }
  if (!deliveryArea || deliveryArea.length > 80) {
    return { ok: false, error: "Enter a delivery area (up to 80 characters)." };
  }
  if (
    typeof raw.deliveryFeeNaira !== "number" ||
    !Number.isInteger(raw.deliveryFeeNaira) ||
    raw.deliveryFeeNaira < 0 ||
    raw.deliveryFeeNaira > 1_000_000
  ) {
    return { ok: false, error: "Enter a whole Naira delivery fee from 0 to 1,000,000." };
  }
  if (supportPhone.length > 30) {
    return { ok: false, error: "Support phone can be up to 30 characters." };
  }
  if (businessHours.length > 120) {
    return { ok: false, error: "Business hours can be up to 120 characters." };
  }

  return {
    ok: true,
    data: {
      storeName,
      deliveryArea,
      deliveryFeeNaira: raw.deliveryFeeNaira,
      supportPhone,
      supportWhatsapp,
      businessHours,
    },
  };
}
