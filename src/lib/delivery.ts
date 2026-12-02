import type { StoreSettings } from "./types";

/**
 * Current flat delivery fee for Ushafa. Centralized here so zone- or
 * distance-based pricing can replace it cleanly later, and used as fallback
 * before store_settings is migrated.
 */
export const DEFAULT_DELIVERY_AREA = "Ushafa";
export const FLAT_DELIVERY_FEE_NAIRA = 1200;

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  storeName: "EasyGet",
  deliveryArea: DEFAULT_DELIVERY_AREA,
  deliveryFeeNaira: FLAT_DELIVERY_FEE_NAIRA,
  supportPhone: "",
  supportWhatsapp: process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "",
  businessHours: "Daily, 8:00 AM – 10:00 PM",
};
