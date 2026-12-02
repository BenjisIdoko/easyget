"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, ClipboardCopy, Loader2, ShieldAlert, ShieldCheck } from "lucide-react";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime } from "@/lib/lagos-time";
import { formatRestaurantOrderText } from "@/lib/admin-order-format";
import type { GroupStatus } from "@/lib/order-status";
import { setGroupStatus, setPrescriptionChecked } from "@/app/(admin)/admin/(panel)/orders/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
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
    <Card className={cn(isCancelled && "opacity-75")}>
      <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="secondary"
              className={cn(
                "text-[11px] font-semibold uppercase tracking-wide",
                isPharmacy ? "bg-pharmacy-light text-pharmacy" : "bg-food-light text-food-dark"
              )}
            >
              {isPharmacy ? "Pharmacy" : "Restaurant"}
            </Badge>
            <GroupStatusPill status={group.status} />
          </div>
          <CardTitle className="font-display text-lg">{group.label}</CardTitle>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <span
            className={cn(
              "font-display text-base font-semibold tabular-nums",
              isCancelled && "text-muted-foreground line-through"
            )}
          >
            {formatNaira(group.subtotalNaira)}
          </span>
          <Button type="button" variant="outline" size="sm" onClick={handleCopy} className="min-h-11 px-3.5">
            {copied ? (
              <>
                <Check className="size-4 text-pharmacy" aria-hidden /> Copied
              </>
            ) : (
              <>
                <ClipboardCopy className="size-4" aria-hidden /> Copy restaurant order
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Items list */}
        <ul className="divide-y divide-border rounded-lg border border-border bg-muted/40 px-4">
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
                      {item.name} <span className="text-muted-foreground">× {item.quantity}</span>
                    </p>
                    <p className="text-xs text-muted-foreground">{formatNaira(item.unitPriceNaira)} each</p>
                  </div>
                  <span className="shrink-0 font-semibold tabular-nums">
                    {formatNaira(item.unitPriceNaira * item.quantity)}
                  </span>
                </div>

                {item.requiresPrescription && (
                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2.5">
                    <div className="flex items-center gap-2 text-xs">
                      {item.prescriptionChecked ? (
                        <>
                          <ShieldCheck className="size-4 shrink-0 text-pharmacy" aria-hidden />
                          <span className="font-medium text-pharmacy">
                            Prescription checked by {checkerLabel}
                            {item.checkedAt ? ` · ${formatLagosDateTime(item.checkedAt)}` : ""}
                          </span>
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="size-4 shrink-0 text-destructive" aria-hidden />
                          <span className="font-medium text-destructive">
                            Prescription check required
                            {!isPharmacist && " (pharmacist only)"}
                          </span>
                        </>
                      )}
                    </div>

                    <Button
                      type="button"
                      size="sm"
                      variant={item.prescriptionChecked ? "secondary" : "default"}
                      disabled={!isPharmacist || isToggling}
                      onClick={() => handlePrescriptionToggle(item)}
                      aria-pressed={item.prescriptionChecked}
                      title={isPharmacist ? undefined : "Only a pharmacist account can tick this"}
                      className={cn(
                        "min-h-11 px-3.5 text-xs font-semibold",
                        item.prescriptionChecked && "bg-pharmacy-light text-pharmacy hover:bg-pharmacy/15"
                      )}
                    >
                      {isToggling && <Loader2 className="size-3.5 animate-spin" aria-hidden />}
                      {item.prescriptionChecked ? "Checked (undo)" : "Mark prescription checked"}
                    </Button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>

        <Separator />

        {/* Group status buttons */}
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Part status</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {GROUP_STATUSES.map((status) => {
              const active = group.status === status;
              return (
                <Button
                  key={status}
                  type="button"
                  disabled={pendingStatus}
                  onClick={() => handleStatus(status)}
                  aria-pressed={active}
                  variant={active ? (status === "cancelled" ? "destructive" : "default") : "outline"}
                  className="min-h-11 rounded-lg px-4 text-xs font-semibold"
                >
                  {GROUP_STATUS_LABEL[status]}
                </Button>
              );
            })}
          </div>
        </div>

        {error && (
          <Alert variant="destructive">
            <AlertCircle className="size-4" aria-hidden />
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}
      </CardContent>
    </Card>
  );
}
