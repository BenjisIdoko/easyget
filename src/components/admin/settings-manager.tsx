"use client";

import { useState, useTransition } from "react";
import {
  AlertCircle,
  Check,
  Database,
  KeyRound,
  Loader2,
  ShieldCheck,
  Store,
  User,
  Users,
} from "lucide-react";
import type { StoreSettings } from "@/lib/types";
import {
  setStaffPharmacist,
  updateAdminPassword,
  updateAdminProfile,
  updateStoreSettings,
} from "@/app/(admin)/admin/(panel)/settings/actions";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export interface AdminTeamMember {
  userId: string;
  email: string;
  displayName: string;
  isPharmacist: boolean;
}

export function SettingsManager({
  currentUserId,
  email,
  isPharmacist,
  initialFullName,
  initialPhone,
  storeSettings,
  storeSettingsMigrated,
  team,
}: {
  currentUserId: string;
  email: string;
  isPharmacist: boolean;
  initialFullName: string;
  initialPhone: string;
  storeSettings: StoreSettings;
  storeSettingsMigrated: boolean;
  team: AdminTeamMember[];
}) {
  // Profile
  const [fullName, setFullName] = useState(initialFullName);
  const [phone, setPhone] = useState(initialPhone);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);
  const [pendingProfile, startProfile] = useTransition();

  // Password
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [pendingPassword, startPassword] = useTransition();

  // Store settings
  const [storeName, setStoreName] = useState(storeSettings.storeName);
  const [deliveryArea, setDeliveryArea] = useState(storeSettings.deliveryArea);
  const [deliveryFeeInput, setDeliveryFeeInput] = useState(String(storeSettings.deliveryFeeNaira));
  const [supportPhone, setSupportPhone] = useState(storeSettings.supportPhone);
  const [supportWhatsapp, setSupportWhatsapp] = useState(storeSettings.supportWhatsapp);
  const [businessHours, setBusinessHours] = useState(storeSettings.businessHours);
  const [storeError, setStoreError] = useState<string | null>(null);
  const [storeSaved, setStoreSaved] = useState(false);
  const [pendingStore, startStore] = useTransition();

  // Team
  const [teamError, setTeamError] = useState<string | null>(null);
  const [togglingUserId, setTogglingUserId] = useState<string | null>(null);

  function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setProfileError(null);
    setProfileSaved(false);
    startProfile(async () => {
      const res = await updateAdminProfile({ fullName, phone });
      if (!res.ok) {
        setProfileError(res.error);
      } else {
        setProfileSaved(true);
        setTimeout(() => setProfileSaved(false), 2500);
      }
    });
  }

  function handleSavePassword(e: React.FormEvent) {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSaved(false);
    startPassword(async () => {
      const res = await updateAdminPassword(newPassword, confirmPassword);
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

  function handleSaveStore(e: React.FormEvent) {
    e.preventDefault();
    setStoreError(null);
    setStoreSaved(false);
    const trimmedFee = deliveryFeeInput.trim();
    if (!/^\d+$/.test(trimmedFee)) {
      setStoreError("Enter a whole Naira delivery fee (0 or more).");
      return;
    }
    const fee = Number.parseInt(trimmedFee, 10);
    startStore(async () => {
      const res = await updateStoreSettings({
        storeName,
        deliveryArea,
        deliveryFeeNaira: fee,
        supportPhone,
        supportWhatsapp,
        businessHours,
      });
      if (!res.ok) {
        setStoreError(res.error);
      } else {
        setStoreSaved(true);
        setTimeout(() => setStoreSaved(false), 2500);
      }
    });
  }

  async function handleTogglePharmacist(member: AdminTeamMember, next: boolean) {
    setTeamError(null);
    setTogglingUserId(member.userId);
    try {
      const res = await setStaffPharmacist(member.userId, next);
      if (!res.ok) setTeamError(res.error);
    } finally {
      setTogglingUserId(null);
    }
  }

  const initials = (fullName.trim() || email.split("@")[0] || "EG").slice(0, 2).toUpperCase();

  return (
    <Tabs defaultValue="profile" className="space-y-5">
      <TabsList className="h-12 w-full p-1 sm:w-auto">
        <TabsTrigger value="profile" className="min-h-10 gap-1.5 px-4">
          <User className="size-4" aria-hidden />
          My Profile
        </TabsTrigger>
        <TabsTrigger value="store" className="min-h-10 gap-1.5 px-4">
          <Store className="size-4" aria-hidden />
          Store Settings
        </TabsTrigger>
        <TabsTrigger value="team" className="min-h-10 gap-1.5 px-4">
          <Users className="size-4" aria-hidden />
          Team ({team.length})
        </TabsTrigger>
      </TabsList>

      {/* My Profile & Password */}
      <TabsContent value="profile" className="space-y-5">
        <Card>
          <CardHeader className="flex flex-row flex-wrap items-center gap-4 space-y-0">
            <Avatar className="size-12">
              <AvatarFallback className="bg-brand-light font-display text-sm font-semibold text-brand-dark">
                {initials}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle className="font-display text-lg">
                  {fullName || email}
                </CardTitle>
                <Badge
                  variant="secondary"
                  className={isPharmacist ? "bg-pharmacy-light text-pharmacy" : ""}
                >
                  {isPharmacist ? "Admin · Pharmacist" : "Admin"}
                </Badge>
              </div>
              <CardDescription className="truncate">{email}</CardDescription>
            </div>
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
                  <Label htmlFor="admin-prof-name">Display name</Label>
                  <Input
                    id="admin-prof-name"
                    type="text"
                    required
                    maxLength={100}
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Ben Idoko"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="admin-prof-phone">Staff phone (optional)</Label>
                  <Input
                    id="admin-prof-phone"
                    type="tel"
                    inputMode="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="0801 234 5678"
                    className="h-11"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={pendingProfile} className="min-h-11">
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

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-display text-base">
              <KeyRound className="size-4 text-muted-foreground" aria-hidden />
              Change password
            </CardTitle>
            <CardDescription>Update your staff login password (minimum 8 characters).</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSavePassword} className="space-y-4">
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
                  <Label htmlFor="admin-new-pass">New password</Label>
                  <Input
                    id="admin-new-pass"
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
                  <Label htmlFor="admin-confirm-pass">Confirm new password</Label>
                  <Input
                    id="admin-confirm-pass"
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
                <Button type="submit" disabled={pendingPassword} className="min-h-11">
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

      {/* Store Settings */}
      <TabsContent value="store" className="space-y-4">
        {!storeSettingsMigrated && (
          <Alert className="border-food/30 bg-food-light/70 text-food-dark">
            <Database className="size-4" aria-hidden />
            <AlertTitle>One-time database update required</AlertTitle>
            <AlertDescription className="text-food-dark/90">
              Run <code>supabase/migrations/20261202000000_profiles_and_settings.sql</code> in your
              Supabase SQL Editor to persist changes to store settings and customer profiles.
            </AlertDescription>
          </Alert>
        )}

        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Store &amp; delivery settings</CardTitle>
            <CardDescription>
              Changes apply immediately to cart, checkout, and new orders across the storefront.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSaveStore} className="space-y-4">
              {storeError && (
                <Alert variant="destructive">
                  <AlertCircle className="size-4" aria-hidden />
                  <AlertDescription>{storeError}</AlertDescription>
                </Alert>
              )}
              {storeSaved && (
                <Alert className="border-pharmacy/30 bg-pharmacy-light/70 text-pharmacy">
                  <Check className="size-4" aria-hidden />
                  <AlertDescription className="text-pharmacy">
                    Store settings saved and storefront updated.
                  </AlertDescription>
                </Alert>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="store-name">Store name</Label>
                  <Input
                    id="store-name"
                    type="text"
                    required
                    maxLength={80}
                    value={storeName}
                    onChange={(e) => setStoreName(e.target.value)}
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-hours">Business hours</Label>
                  <Input
                    id="store-hours"
                    type="text"
                    maxLength={120}
                    value={businessHours}
                    onChange={(e) => setBusinessHours(e.target.value)}
                    placeholder="Daily, 8:00 AM – 10:00 PM"
                    className="h-11"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="store-area">Delivery area</Label>
                  <Input
                    id="store-area"
                    type="text"
                    required
                    maxLength={80}
                    value={deliveryArea}
                    onChange={(e) => setDeliveryArea(e.target.value)}
                    placeholder="Ushafa"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-fee">Flat delivery fee (₦)</Label>
                  <Input
                    id="store-fee"
                    type="number"
                    inputMode="numeric"
                    required
                    min={0}
                    max={1000000}
                    step={1}
                    value={deliveryFeeInput}
                    onChange={(e) => setDeliveryFeeInput(e.target.value)}
                    className="h-11 tabular-nums"
                  />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="store-phone">Support phone (optional)</Label>
                  <Input
                    id="store-phone"
                    type="tel"
                    inputMode="tel"
                    maxLength={30}
                    value={supportPhone}
                    onChange={(e) => setSupportPhone(e.target.value)}
                    placeholder="0801 234 5678"
                    className="h-11"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="store-whatsapp">WhatsApp number (digits only)</Label>
                  <Input
                    id="store-whatsapp"
                    type="tel"
                    inputMode="numeric"
                    maxLength={20}
                    value={supportWhatsapp}
                    onChange={(e) => setSupportWhatsapp(e.target.value)}
                    placeholder="2348012345678"
                    className="h-11 tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <Button type="submit" disabled={pendingStore} size="lg" className="min-h-11">
                  {pendingStore ? (
                    <>
                      <Loader2 className="size-4 animate-spin" aria-hidden /> Saving…
                    </>
                  ) : (
                    "Save store settings"
                  )}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </TabsContent>

      {/* Team & Roles */}
      <TabsContent value="team" className="space-y-4">
        <Card>
          <CardHeader>
            <CardTitle className="font-display text-lg">Staff &amp; pharmacist access</CardTitle>
            <CardDescription>
              Only staff toggled as Pharmacist can tick prescription checks on orders. New staff accounts
              are added in Supabase Auth and inserted into <code>admin_users</code>.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {teamError && (
              <Alert variant="destructive">
                <AlertCircle className="size-4" aria-hidden />
                <AlertDescription>{teamError}</AlertDescription>
              </Alert>
            )}

            <ul className="space-y-2.5">
              {team.map((member) => {
                const isSelf = member.userId === currentUserId;
                const busy = togglingUserId === member.userId;
                const label = member.displayName || member.email || `Staff ${member.userId.slice(0, 8)}`;

                return (
                  <li
                    key={member.userId}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-muted/50 px-4 py-3"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-foreground">{label}</p>
                        {isSelf && <Badge variant="outline">You</Badge>}
                        {member.isPharmacist && (
                          <Badge className="bg-pharmacy-light text-pharmacy">
                            <ShieldCheck className="size-3" aria-hidden /> Pharmacist
                          </Badge>
                        )}
                      </div>
                      {member.email && member.displayName && (
                        <p className="truncate text-xs text-muted-foreground">{member.email}</p>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <Label
                        htmlFor={`rx-role-${member.userId}`}
                        className="cursor-pointer text-xs font-medium text-muted-foreground"
                      >
                        Pharmacist
                      </Label>
                      <Switch
                        id={`rx-role-${member.userId}`}
                        disabled={busy}
                        checked={member.isPharmacist}
                        onCheckedChange={(checked) => handleTogglePharmacist(member, checked)}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </TabsContent>
    </Tabs>
  );
}
