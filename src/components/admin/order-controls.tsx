"use client";

import { useState, useTransition } from "react";
import { Check, Loader2 } from "lucide-react";
import { formatNaira } from "@/lib/format";
import type { OrderStatus } from "@/lib/order-status";
import {
  setDeliveryFee,
  setOrderStatus,
  setPaymentStatus,
  setStaffNotes,
} from "@/app/(admin)/admin/(panel)/orders/actions";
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
  const [confirmCancel, setConfirmCancel] = useState(false);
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

  function handleStatusClick(next: OrderStatus) {
    if (next === status) return;
    setStatusError(null);
    if (next === "cancelled" && !confirmCancel) {
      setConfirmCancel(true);
      return;
    }
    setConfirmCancel(false);
    startStatusTransition(async () => {
      const res = await setOrderStatus(orderId, next);
      if (!res.ok) setStatusError(res.error);
    });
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
      <section className="rounded-3xl bg-surface p-5 ring-1 ring-border">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold">Order status</h2>
          <span className="font-display text-lg font-semibold tabular-nums">{formatNaira(totalNaira)}</span>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {ORDER_STATUSES.map((s) => {
            const active = status === s;
            return (
              <button
                key={s}
                type="button"
                disabled={pendingStatus}
                onClick={() => handleStatusClick(s)}
                aria-pressed={active}
                className={`press min-h-11 rounded-full px-4 text-xs font-semibold transition disabled:opacity-60 ${
                  active
                    ? s === "cancelled"
                      ? "bg-danger text-white"
                      : "bg-ink text-white"
                    : "bg-background text-foreground ring-1 ring-border hover:ring-brand"
                }`}
              >
                {ORDER_STATUS_LABEL[s]}
              </button>
            );
          })}
        </div>

        {confirmCancel && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-red-50 px-4 py-3 text-xs text-danger">
            <span>Cancelling this order cancels every restaurant and pharmacy part. Confirm?</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancel(false)}
                className="press min-h-11 rounded-full bg-surface px-4 font-semibold text-foreground ring-1 ring-border"
              >
                Keep open
              </button>
              <button
                type="button"
                disabled={pendingStatus}
                onClick={() => handleStatusClick("cancelled")}
                className="press min-h-11 rounded-full bg-danger px-4 font-semibold text-white"
              >
                {pendingStatus ? "Cancelling…" : "Yes, cancel order"}
              </button>
            </div>
          </div>
        )}

        {statusError && (
          <p role="alert" className="mt-3 rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
            {statusError}
          </p>
        )}
      </section>

      {/* Delivery fee & payment side by side on wider screens */}
      <div className="grid gap-4 sm:grid-cols-2">
        <form onSubmit={handleFeeSubmit} className="rounded-3xl bg-surface p-5 ring-1 ring-border">
          <label htmlFor="delivery-fee-input" className="font-display text-base font-semibold">
            Delivery fee (₦)
          </label>
          <p className="mt-1 text-xs text-muted">
            Current fee: {deliveryFeeNaira > 0 ? formatNaira(deliveryFeeNaira) : "Not set yet"}
          </p>
          <div className="mt-3 flex gap-2">
            <input
              id="delivery-fee-input"
              type="number"
              inputMode="numeric"
              min={0}
              max={1000000}
              step={1}
              value={feeInput}
              onChange={(e) => setFeeInput(e.target.value)}
              className="input flex-1 tabular-nums"
            />
            <button type="submit" disabled={pendingFee} className="pill-btn shrink-0">
              {pendingFee ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
              ) : feeSaved ? (
                <>
                  <Check className="h-4 w-4" aria-hidden /> Saved
                </>
              ) : (
                "Save fee"
              )}
            </button>
          </div>
          {feeError && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {feeError}
            </p>
          )}
        </form>

        <section className="rounded-3xl bg-surface p-5 ring-1 ring-border">
          <h2 className="font-display text-base font-semibold">Payment (on delivery)</h2>
          <p className="mt-1 text-xs text-muted">Mark paid once cash or transfer is collected.</p>
          <div className="mt-3 flex gap-2">
            {(["unpaid", "paid"] as const).map((p) => {
              const active = paymentStatus === p;
              return (
                <button
                  key={p}
                  type="button"
                  disabled={pendingPayment}
                  onClick={() => handlePayment(p)}
                  aria-pressed={active}
                  className={`press min-h-11 flex-1 rounded-full px-4 text-sm font-semibold transition disabled:opacity-60 ${
                    active
                      ? p === "paid"
                        ? "bg-pharmacy text-white"
                        : "bg-ink text-white"
                      : "bg-background text-foreground ring-1 ring-border hover:ring-brand"
                  }`}
                >
                  {p === "paid" ? "Paid" : "Unpaid"}
                </button>
              );
            })}
          </div>
          {paymentError && (
            <p role="alert" className="mt-2 text-xs font-medium text-danger">
              {paymentError}
            </p>
          )}
        </section>
      </div>

      {/* Staff notes */}
      <form onSubmit={handleNotesSubmit} className="rounded-3xl bg-surface p-5 ring-1 ring-border">
        <label htmlFor="staff-notes-input" className="font-display text-base font-semibold">
          Staff notes
        </label>
        <p className="mt-1 text-xs text-muted">Internal only — never shown to the customer.</p>
        <textarea
          id="staff-notes-input"
          rows={3}
          maxLength={1000}
          value={notesInput}
          onChange={(e) => setNotesInput(e.target.value)}
          placeholder="Rider assignment, call log, substitution note…"
          className="input mt-3 min-h-24 resize-y"
        />
        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-xs text-muted">{notesInput.length}/1000</span>
          <button type="submit" disabled={pendingNotes} className="pill-btn">
            {pendingNotes ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Saving…
              </>
            ) : notesSaved ? (
              <>
                <Check className="h-4 w-4" aria-hidden /> Notes saved
              </>
            ) : (
              "Save notes"
            )}
          </button>
        </div>
        {notesError && (
          <p role="alert" className="mt-2 text-xs font-medium text-danger">
            {notesError}
          </p>
        )}
      </form>
    </div>
  );
}
