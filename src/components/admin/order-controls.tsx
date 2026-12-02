"use client";

import { useState, useTransition } from "react";
import { AlertCircle, Check, Loader2 } from "lucide-react";
import { formatNaira } from "@/lib/format";
import type { OrderStatus } from "@/lib/order-status";
import {
  setDeliveryFee,
  setOrderStatus,
  setPaymentStatus,
  setStaffNotes,
} from "@/app/(admin)/admin/(panel)/orders/actions";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";
import { ORDER_STATUS_LABEL, type PaymentStatus } from "./status-pill";

const ORDER_STATUSES: OrderStatus[] = ["new", "confirmed", "out_for_delivery", "delivered", "cancelled"];

/**
 * Each control saves ONLY its own field so concurrent edits by two staff members
 * do not silently overwrite each other.
 */
export function OrderControls({
  orderId,
  status,
  deliveryFeeNaira,
  totalNaira,
  paymentStatus,
  staffNotes,
}: {
  orderId: string;
  status: OrderStatus;
  deliveryFeeNaira: number;
  totalNaira: number;
  paymentStatus: PaymentStatus;
  staffNotes: string;
}) {
  // Overall status
  const [statusError, setStatusError] = useState<string | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [pendingStatus, startStatusTransition] = useTransition();

  // Delivery fee
  const [feeInput, setFeeInput] = useState(String(deliveryFeeNaira));
  const [feeError, setFeeError] = useState<string | null>(null);
  const [feeSaved, setFeeSaved] = useState(false);
  const [pendingFee, startFeeTransition] = useTransition();

  // Payment status
  const [paymentError, setPaymentError] = useState<string | null>(null);
  const [pendingPayment, startPaymentTransition] = useTransition();

  // Staff notes
  const [notesInput, setNotesInput] = useState(staffNotes);
  const [notesError, setNotesError] = useState<string | null>(null);
  const [notesSaved, setNotesSaved] = useState(false);
  const [pendingNotes, startNotesTransition] = useTransition();

  function commitStatus(next: OrderStatus) {
    setStatusError(null);
    startStatusTransition(async () => {
      const res = await setOrderStatus(orderId, next);
      if (!res.ok) setStatusError(res.error);
    });
  }

  function handleStatusClick(next: OrderStatus) {
    if (next === status) return;
    if (next === "cancelled") {
      setCancelDialogOpen(true);
      return;
    }
    commitStatus(next);
  }

  function handleFeeSubmit(e: React.FormEvent) {
    e.preventDefault();
    setFeeError(null);
    setFeeSaved(false);
    const trimmed = feeInput.trim();
    if (!/^\d+$/.test(trimmed)) {
      setFeeError("Enter a whole Naira amount (0 or more).");
      return;
    }
    const parsed = Number.parseInt(trimmed, 10);
    startFeeTransition(async () => {
      const res = await setDeliveryFee(orderId, parsed);
      if (!res.ok) {
        setFeeError(res.error);
      } else {
        setFeeSaved(true);
        setTimeout(() => setFeeSaved(false), 2000);
      }
    });
  }

  function handlePayment(next: PaymentStatus) {
    if (next === paymentStatus) return;
    setPaymentError(null);
    startPaymentTransition(async () => {
      const res = await setPaymentStatus(orderId, next);
      if (!res.ok) setPaymentError(res.error);
    });
  }

  function handleNotesSubmit(e: React.FormEvent) {
    e.preventDefault();
    setNotesError(null);
    setNotesSaved(false);
    startNotesTransition(async () => {
      const res = await setStaffNotes(orderId, notesInput);
      if (!res.ok) {
        setNotesError(res.error);
      } else {
        setNotesSaved(true);
        setTimeout(() => setNotesSaved(false), 2000);
      }
    });
  }

  return (
    <div className="space-y-4">
      {/* Overall order status */}
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
          <div>
            <CardTitle className="font-display text-base">Order status</CardTitle>
            <CardDescription>Set the overall fulfilment stage.</CardDescription>
          </div>
          <span className="font-display text-xl font-semibold tabular-nums">
            {formatNaira(totalNaira)}
          </span>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap gap-2">
            {ORDER_STATUSES.map((s) => {
              const active = status === s;
              const isCancel = s === "cancelled";
              return (
                <Button
                  key={s}
                  type="button"
                  disabled={pendingStatus}
                  onClick={() => handleStatusClick(s)}
                  aria-pressed={active}
                  variant={active ? (isCancel ? "destructive" : "default") : "outline"}
                  className="min-h-11 rounded-lg px-4 text-xs font-semibold"
                >
                  {ORDER_STATUS_LABEL[s]}
                </Button>
              );
            })}
          </div>

          {statusError && (
            <Alert variant="destructive">
              <AlertCircle className="size-4" aria-hidden />
              <AlertDescription>{statusError}</AlertDescription>
            </Alert>
          )}
        </CardContent>
      </Card>

      {/* Shadcn AlertDialog for order cancellation */}
      <AlertDialog open={cancelDialogOpen} onOpenChange={setCancelDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Cancel this order?</AlertDialogTitle>
            <AlertDialogDescription>
              Cancelling this order will also cancel every restaurant and pharmacy part inside it. You can still
              view it in order history.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="min-h-11">Keep open</AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              className="min-h-11"
              onClick={() => commitStatus("cancelled")}
            >
              Yes, cancel order
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Delivery fee & payment side by side */}
      <div className="grid gap-4 sm:grid-cols-2">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base">
              <Label htmlFor="delivery-fee-input" className="font-display text-base font-semibold">
                Delivery fee (₦)
              </Label>
            </CardTitle>
            <CardDescription>
              Current fee: {deliveryFeeNaira > 0 ? formatNaira(deliveryFeeNaira) : "Not set yet"}
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleFeeSubmit} className="space-y-2.5">
              <div className="flex gap-2">
                <Input
                  id="delivery-fee-input"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={1000000}
                  step={1}
                  value={feeInput}
                  onChange={(e) => setFeeInput(e.target.value)}
                  className="h-11 flex-1 tabular-nums"
                />
                <Button type="submit" disabled={pendingFee} className="min-h-11 shrink-0 px-4">
                  {pendingFee ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden />
                  ) : feeSaved ? (
                    <>
                      <Check className="size-4" aria-hidden /> Saved
                    </>
                  ) : (
                    "Save fee"
                  )}
                </Button>
              </div>
              {feeError && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {feeError}
                </p>
              )}
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="font-display text-base">Payment (on delivery)</CardTitle>
            <CardDescription>Mark paid once cash or transfer is collected.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <div className="grid grid-cols-2 gap-2">
              {(["unpaid", "paid"] as const).map((p) => {
                const active = paymentStatus === p;
                return (
                  <Button
                    key={p}
                    type="button"
                    disabled={pendingPayment}
                    onClick={() => handlePayment(p)}
                    aria-pressed={active}
                    variant={active ? "default" : "outline"}
                    className={cn(
                      "min-h-11 font-semibold",
                      active && p === "paid" && "bg-pharmacy text-white hover:bg-pharmacy/90"
                    )}
                  >
                    {p === "paid" ? "Paid" : "Unpaid"}
                  </Button>
                );
              })}
            </div>
            {paymentError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {paymentError}
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Staff notes */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="font-display text-base">
            <Label htmlFor="staff-notes-input" className="font-display text-base font-semibold">
              Staff notes
            </Label>
          </CardTitle>
          <CardDescription>Internal only — never shown to the customer.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleNotesSubmit} className="space-y-3">
            <Textarea
              id="staff-notes-input"
              rows={3}
              maxLength={1000}
              value={notesInput}
              onChange={(e) => setNotesInput(e.target.value)}
              placeholder="Rider assignment, call log, substitution note…"
              className="min-h-24 resize-y"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs text-muted-foreground tabular-nums">{notesInput.length}/1000</span>
              <Button type="submit" disabled={pendingNotes} className="min-h-11">
                {pendingNotes ? (
                  <>
                    <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
                  </>
                ) : notesSaved ? (
                  <>
                    <Check className="size-4" aria-hidden /> Notes saved
                  </>
                ) : (
                  "Save notes"
                )}
              </Button>
            </div>
            {notesError && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {notesError}
              </p>
            )}
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
