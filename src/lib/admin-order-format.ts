export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function formatRestaurantOrderText(input: {
  reference: string;
  groupLabel: string;
  items: { name: string; quantity: number }[];
  customerFullName: string;
  address: string;
}): string {
  const firstName = input.customerFullName.trim().split(/\s+/)[0] || "Customer";
  const lines = [
    `EasyGet Order ${input.reference}`,
    `Restaurant: ${input.groupLabel}`,
    "",
    "Items:",
    ...input.items.map((item) => `- ${item.quantity}x ${item.name}`),
    "",
    `Customer: ${firstName}`,
    `Address: ${input.address.trim()}`,
  ];
  return lines.join("\n");
}

/** Normalize a phone string into a safe tel: href. */
export function normalizeTelHref(phone: string): string {
  const trimmed = phone.trim();
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  return `tel:${hasPlus ? "+" : ""}${digits}`;
}

/** Strip quotes, backslashes, and wildcards so a search string cannot break PostgREST filters. */
export function sanitizeSearchQuery(raw: string): string {
  return raw.replace(/["\\*]/g, "").trim().slice(0, 100);
}
