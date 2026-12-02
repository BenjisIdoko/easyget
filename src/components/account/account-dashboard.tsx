"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  ExternalLink,
  KeyRound,
  Loader2,
  LogOut,
  Package,
  User,
} from "lucide-react";
import type { UserProfile } from "@/lib/types";
import type { GroupStatus, OrderStatus } from "@/lib/order-status";
import { formatNaira } from "@/lib/format";
import { formatLagosDateTime } from "@/lib/lagos-time";
import {
  signOutCustomer,
  updateCustomerPassword,
  updateCustomerProfile,
} from "@/app/(shop)/account/actions";
import { OrderStatusPill, PaymentStatusPill, type PaymentStatus } from "@/components/admin/status-pill";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";

export interface CustomerOrderSummary {
  id: string;
  reference: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  deliveryFeeNaira: number;
  totalNaira: number;
  address: string;
  createdAt: string;
  groups: {
    label: string;
    status: GroupStatus;
    subtotalNaira: number;
    items: { name: string; quantity: number; unitPriceNaira: number }[];
  }[];
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "EG";
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return source.slice(0, 2).toUpperCase();
}

export function AccountDashboard({
  profile,
  orders,
}: {
  profile: UserProfile;
  orders: CustomerOrderSummary[];
}) {
  // Profile state
  const [fullName, setFullName] = useState(profile.fullName);
  const [phone, setPhone] = useState(profile.phone);
  const [defaultAddress, setDefaultAddress] = useState(profile.defaultAddress);
  const [deliveryNotes, setDeliveryNotes] = useState(profile.deliveryNotes);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [pendingProfile, startProfileTransition] = useTransition();

  // Password state
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [pendingPassword, startPasswordTransition] = useTransition();

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    startProfileTransition(async () => {
      const res = await updateCustomerProfile({
        fullName,
        phone,
        defaultAddress,
        deliveryNotes,
      });
      if (!res.ok) {
        setProfileError(res.error);
      } else {
        setProfileSaved(true);
        setTimeout(() => setProfileSaved(false), 2500);
      }
    });
  }

  function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    startPasswordTransition(async () => {
      const res = await updateCustomerPassword(newPassword, confirmPassword);
      if (!res.ok) {
        setPasswordError(res.error);
      } else {
        setNewPassword("");
        setConfirmPassword("");
        setPasswordSaved(true);
        setTimeout(() => setPasswordSaved(false), 3000);
      }
    });
  }

  return (
    <div className="space-y-6">
      {/* Account header */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-4 pt-0">
          <div className="flex items-center gap-3.5">
            <Avatar className="size-12">
              <AvatarFallback className="bg-brand-light font-display text-sm font-semibold text-brand-dark">
                {getInitials(fullName, profile.email)}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-semibold tracking-tight">
                {fullName || "My Account"}
              </h1>
              <p className="truncate text-sm text-muted-foreground">{profile.email}</p>
            </div>
          </div>

          <form action={signOutCustomer}>
            <Button type="submit" variant="outline" className="min-h-11 gap-2">
              <LogOut className="size-4" aria-hidden /> Sign out
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Tabs: Orders, Profile, Security */}
      <Tabs defaultValue="orders" className="space-y-4">
        <TabsList className="h-12 w-full bg-secondary p-1 sm:w-auto">
          <TabsTrigger value="orders" className="min-h-10 gap-1.5 px-4">
            <Package className="size-4" aria-hidden />
            Orders ({orders.length})
          </TabsTrigger>
          <TabsTrigger value="profile" className="min-h-10 gap-1.5 px-4">
            <User className="size-4" aria-hidden />
            Profile
          </TabsTrigger>
          <TabsTrigger value="security" className="min-h-10 gap-1.5 px-4">
            <KeyRound className="size-4" aria-hidden />
            Settings
          </TabsTrigger>
        </TabsList>

        {/* Orders tab */}
        <TabsContent value="orders" className="space-y-4">
          {orders.length === 0 ? (
            <Card>
              <CardContent className="space-y-4 py-10 text-center">
                <p className="font-display text-base font-semibold">No orders yet</p>
                <p className="text-sm text-muted-foreground">
                  Orders you place while signed in will appear here with live status updates.
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <Button asChild className="min-h-11">
                    <Link href="/food-market">Browse Food Market</Link>
                  </Button>
                  <Button asChild variant="outline" className="min-h-11">
                    <Link href="/pharmacy">Browse Pharmacy</Link>
                  </Button>
                </div>
              </CardContent>
            </Card>
          ) : (
            <div className="space-y-4">
              {orders.map((order) => (
                <Card key={order.id}>
                  <CardHeader className="flex flex-row flex-wrap items-start justify-between gap-3 space-y-0 pb-2">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-mono text-base">{order.reference}</CardTitle>
                        <OrderStatusPill status={order.status} />
                        <PaymentStatusPill status={order.paymentStatus} />
                      </div>
                      <CardDescription className="mt-1">
                        {formatLagosDateTime(order.createdAt)} · {order.address}
                      </CardDescription>
                    </div>
                    <Button asChild variant="outline" size="sm" className="min-h-11 gap-1.5">
                      <Link href={`/checkout/success?ref=${order.reference}`}>
                        Receipt <ExternalLink className="size-3.5" aria-hidden />
                      </Link>
                    </Button>
                  </CardHeader>

                  <CardContent className="space-y-3">
                    <div className="space-y-2.5 rounded-xl bg-secondary/60 p-3.5">
                      {order.groups.map((g, idx) => (
                        <div key={`${g.label}-${idx}`} className={g.status === "cancelled" ? "opacity-60" : ""}>
                          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                            {g.label}
                            {g.status === "cancelled" && " (cancelled)"}
                          </p>
                          <ul className="mt-1 space-y-1 text-sm">
                            {g.items.map((item, itemIdx) => (
                              <li key={`${item.name}-${itemIdx}`} className="flex justify-between gap-2">
                                <span>
                                  {item.name} <span className="text-muted-foreground">× {item.quantity}</span>
                                </span>
                                <span className="font-medium tabular-nums">
                                  {formatNaira(item.unitPriceNaira * item.quantity)}
                                </span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>

                    <Separator />

                    <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <span className="text-muted-foreground">
                        Delivery fee: {formatNaira(order.deliveryFeeNaira)}
                      </span>
                      <span className="font-display text-base font-semibold tabular-nums">
                        Total: {formatNaira(order.totalNaira)}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </TabsContent>

        {/* Profile tab */}
        <TabsContent value="profile">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Delivery profile</CardTitle>
              <CardDescription>
                Saved here so your details pre-fill automatically when you check out.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSaveProfile} className="space-y-4">
                {profileError && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" aria-hidden />
                    <AlertDescription>{profileError}</AlertDescription>
                  </Alert>
                )}
                {profileSaved && (
                  <Alert className="border-pharmacy/30 bg-pharmacy-light/70 text-pharmacy">
                    <Check className="size-4" aria-hidden />
                    <AlertDescription className="text-pharmacy">Profile updated.</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="prof-name">Full name</Label>
                    <Input
                      id="prof-name"
                      type="text"
                      required
                      maxLength={100}
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="prof-phone">Phone number</Label>
                    <Input
                      id="prof-phone"
                      type="tel"
                      inputMode="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="0801 234 5678"
                      className="h-11"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="prof-address">Default delivery address</Label>
                  <Textarea
                    id="prof-address"
                    rows={3}
                    maxLength={300}
                    value={defaultAddress}
                    onChange={(e) => setDefaultAddress(e.target.value)}
                    placeholder="House number, street, landmark in Ushafa…"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="prof-notes">Default rider or pharmacist notes (optional)</Label>
                  <Textarea
                    id="prof-notes"
                    rows={2}
                    maxLength={500}
                    value={deliveryNotes}
                    onChange={(e) => setDeliveryNotes(e.target.value)}
                    placeholder="Gate instructions, call on arrival…"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={pendingProfile} size="lg" className="min-h-11">
                    {pendingProfile ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
                      </>
                    ) : (
                      "Save profile"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Security / Settings tab */}
        <TabsContent value="security" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="font-display text-lg">Change password</CardTitle>
              <CardDescription>Choose a strong password of at least 8 characters.</CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleChangePassword} className="space-y-4">
                {passwordError && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" aria-hidden />
                    <AlertDescription>{passwordError}</AlertDescription>
                  </Alert>
                )}
                {passwordSaved && (
                  <Alert className="border-pharmacy/30 bg-pharmacy-light/70 text-pharmacy">
                    <Check className="size-4" aria-hidden />
                    <AlertDescription className="text-pharmacy">Password updated.</AlertDescription>
                  </Alert>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="cust-new-pass">New password</Label>
                    <Input
                      id="cust-new-pass"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="h-11"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="cust-confirm-pass">Confirm new password</Label>
                    <Input
                      id="cust-confirm-pass"
                      type="password"
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="h-11"
                    />
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button type="submit" disabled={pendingPassword} size="lg" className="min-h-11">
                    {pendingPassword ? (
                      <>
                        <Loader2 className="size-4 animate-spin" aria-hidden /> Updating…
                      </>
                    ) : (
                      "Update password"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
