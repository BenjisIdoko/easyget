"use client";

import { useState, useTransition } from "react";
import { Check, ClipboardCopy, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime } from "@/lib/lagos-time";
import { formatRestaurantOrderText } from "@/lib/admin-order-format";
import type { GroupStatus } from "@/lib/order-status";
import { setGroupStatus, setPrescriptionChecked } from "@/app/(admin)/admin/(panel)/orders/actions";
import { GROUP_STATUS_LABEL, GroupStatusPill } from "./status-pill";

export interface AdminOrderItemView {
  id: string;
  name: string;
  quantity: number;
  unitPriceNaira: number;
  requiresPrescription: boolean;
  prescriptionChecked: boolean;
  checkedBy: string | null;
  checkedAt: string | null;
}

export interface AdminOrderGroupView {
  id: string;
  vendorId: string | null;
  label: string;
  subtotalNaira: number;
  status: GroupStatus;
  items: AdminOrderItemView[];
}

const GROUP_STATUSES: GroupStatus[] = ["pending", "confirmed", "ready", "picked_up", "cancelled"];

export function OrderGroupCard({
  group,
  orderReference,
  customerFullName,
  address,
  currentUserId,
  isPharmacist,
}: {
  group: AdminOrderGroupView;
  orderReference: string;
  customerFullName: string;
  address: string;
  currentUserId: string;
  isPharmacist: boolean;
}) {
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pendingStatus, startStatusTransition] = useTransition();
  const [pendingItemId, setPendingItemId] = useState<string | null>(null);

  const isPharmacy = group.vendorId === null;
  const isCancelled = group.status === "cancelled";

  async function handleCopy() {
    const text = formatRestaurantOrderText({
      reference: orderReference,
      groupLabel: group.label,
      items: group.items.map((item) => ({ name: item.name, quantity: item.quantity })),
      customerFullName,
      address,
    });
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setError("Could not copy to clipboard.");
    }
  }

  function handleStatus(next: GroupStatus) {
    if (next === group.status) return;
    setError(null);
    startStatusTransition(async () => {
      const res = await setGroupStatus(group.id, next);
      if (!res.ok) setError(res.error);
    });
  }

  async function handlePrescriptionToggle(item: AdminOrderItemView) {
    if (!isPharmacist || pendingItemId) return;
    setError(null);
    setPendingItemId(item.id);
    try {
      const res = await setPrescriptionChecked(item.id, !item.prescriptionChecked);
      if (!res.ok) setError(res.error);
    } finally {
      setPendingItemId(null);
    }
  }

  return (
    <section
      className={`rounded-3xl bg-surface p-5 ring-1 ring-border ${isCancelled ? "opacity-75" : ""}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                isPharmacy ? "bg-pharmacy-light text-pharmacy" : "bg-food-light text-food-dark"
              }`}
            >
              {isPharmacy ? "Pharmacy" : "Restaurant"}
            </span>
            <GroupStatusPill status={group.status} />
          </div>
          <h3 className="mt-2 font-display text-lg font-semibold">{group.label}</h3>
        </div>

        <div className="flex items-center gap-3">
          <span
            className={`font-display text-base font-semibold tabular-nums ${
              isCancelled ? "line-through text-muted" : ""
            }`}
          >
            {formatNaira(group.subtotalNaira)}
          </span>
          <button
            type="button"
            onClick={handleCopy}
            className="press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold text-ink ring-1 ring-border hover:border-brand hover:text-brand"
          >
            {copied ? (
              <>
                <Check className="h-4 w-4 text-pharmacy" aria-hidden /> Copied
              </>
            ) : (
              <>
                <ClipboardCopy className="h-4 w-4" aria-hidden /> Copy restaurant order
              </>
            )}
          </button>
        </div>
      </div>

      {/* Items list */}
      <ul className="mt-4 divide-y divide-border rounded-2xl bg-background px-4">
        {group.items.map((item) => {
          const isToggling = pendingItemId === item.id;
          const checkerLabel = item.checkedBy
            ? item.checkedBy === currentUserId
              ? "You"
              : `Pharmacist (${item.checkedBy.slice(0, 8)})`
            : "Pharmacist";

          return (
            <li key={item.id} className="py-3">
              <div className="flex items-start justify-between gap-3 text-sm">
                <div className="min-w-0">
                  <p className="font-medium text-foreground">
                    {item.name} <span className="text-muted">× {item.quantity}</span>
                  </p>
                  <p className="text-xs text-muted">{formatNaira(item.unitPriceNaira)} each</p>
                </div>
                <span className="shrink-0 font-semibold tabular-nums">
                  {formatNaira(item.unitPriceNaira * item.quantity)}
                </span>
              </div>

              {item.requiresPrescription && (
                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-surface px-3 py-2.5 ring-1 ring-border">
                  <div className="flex items-center gap-2 text-xs">
                    {item.prescriptionChecked ? (
                      <>
                        <ShieldCheck className="h-4 w-4 shrink-0 text-pharmacy" aria-hidden />
                        <span className="font-medium text-pharmacy">
                          Prescription checked by {checkerLabel}
                          {item.checkedAt ? ` · ${formatLagosDateTime(item.checkedAt)}` : ""}
                        </span>
                      </>
                    ) : (
                      <>
                        <ShieldAlert className="h-4 w-4 shrink-0 text-danger" aria-hidden />
                        <span className="font-medium text-danger">
                          Prescription check required
                          {!isPharmacist && " (pharmacist only)"}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={!isPharmacist || isToggling}
                    onClick={() => handlePrescriptionToggle(item)}
                    aria-pressed={item.prescriptionChecked}
                    title={isPharmacist ? undefined : "Only a pharmacist account can tick this"}
                    className={`press inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-xs font-semibold transition disabled:cursor-not-allowed disabled:opacity-50 ${
                      item.prescriptionChecked
                        ? "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                        : "bg-ink text-white hover:bg-brand-dark"
                    }`}
                  >
                    {isToggling && <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />}
                    {item.prescriptionChecked ? "Checked (undo)" : "Mark prescription checked"}
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {/* Group status buttons */}
      <div className="mt-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Part status</p>
        <div className="mt-2 flex flex-wrap gap-2">
          {GROUP_STATUSES.map((status) => {
            const active = group.status === status;
            return (
              <button
                key={status}
                type="button"
                disabled={pendingStatus}
                onClick={() => handleStatus(status)}
                aria-pressed={active}
                className={`press min-h-11 rounded-full px-4 text-xs font-semibold transition disabled:opacity-60 ${
                  active
                    ? status === "cancelled"
                      ? "bg-danger text-white"
                      : "bg-ink text-white"
                    : "bg-background text-foreground ring-1 ring-border hover:ring-brand"
                }`}
              >
                {GROUP_STATUS_LABEL[status]}
              </button>
            );
          })}
        </div>
      </div>

      {error && (
        <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </section>
  );
}
