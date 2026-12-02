"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createSessionClient } from "@/lib/supabase/server";
import {
  validatePasswordChange,
  validateProfileInput,
  type ProfileInput,
} from "@/lib/profile-validation";

export type AuthFormState = {
  error: string | null;
  notice?: string | null;
  email?: string;
  fullName?: string;
  phone?: string;
};

export type AccountActionResult = { ok: true; message?: string } | { ok: false; error: string };

function safeRedirectPath(raw: FormDataEntryValue | null): string {
  const s = typeof raw === "string" ? raw.trim() : "";
  if (s.startsWith("/") && !s.startsWith("//") && !s.startsWith("/admin")) {
    return s;
  }
  return "/account";
}

export async function signInCustomer(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const nextPath = safeRedirectPath(formData.get("next"));

  if (!email || !password) {
    return { error: "Enter your email and password.", email };
  }

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: "That email and password don't match. Check them and try again.", email };
  }

  redirect(nextPath);
}

export async function signUpCustomer(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const fullName = String(formData.get("fullName") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const defaultAddress = String(formData.get("defaultAddress") ?? "").trim();
  const nextPath = safeRedirectPath(formData.get("next"));

  const profileCheck = validateProfileInput({
    fullName,
    phone,
    defaultAddress,
    deliveryNotes: "",
  });
  if (!profileCheck.ok) {
    return { error: profileCheck.error, email, fullName, phone };
  }
  if (!email || !email.includes("@")) {
    return { error: "Enter a valid email address.", email, fullName, phone };
  }
  if (password.length < 8) {
    return { error: "Password must be at least 8 characters.", email, fullName, phone };
  }

  const supabase = await createSessionClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        full_name: profileCheck.data.fullName,
        phone: profileCheck.data.phone,
      },
    },
  });

  if (error) {
    return { error: error.message || "Could not create account. Please try again.", email, fullName, phone };
  }

  if (data.user && data.session) {
    // Save profile immediately when auto-confirmed.
    await supabase.from("profiles").upsert({
      user_id: data.user.id,
      full_name: profileCheck.data.fullName,
      phone: profileCheck.data.phone,
      default_address: profileCheck.data.defaultAddress,
      delivery_notes: "",
    });
    redirect(nextPath);
  }

  return {
    error: null,
    notice: "Account created! Check your email to confirm your address, then sign in.",
    email,
  };
}

export async function signOutCustomer() {
  const supabase = await createSessionClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function updateCustomerProfile(input: ProfileInput): Promise<AccountActionResult> {
  const validated = validateProfileInput(input);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, error: "Please sign in first." };

  // Keep auth user_metadata synced as a fallback alongside the profiles table.
  await supabase.auth.updateUser({
    data: {
      full_name: validated.data.fullName,
      phone: validated.data.phone,
    },
  });

  const { error } = await supabase.from("profiles").upsert({
    user_id: data.user.id,
    full_name: validated.data.fullName,
    phone: validated.data.phone,
    default_address: validated.data.defaultAddress,
    delivery_notes: validated.data.deliveryNotes,
  });

  if (error) {
    return { ok: false, error: `Could not save profile: ${error.message}` };
  }

  revalidatePath("/account");
  return { ok: true, message: "Profile saved." };
}

export async function updateCustomerPassword(
  password: string,
  confirmPassword: string
): Promise<AccountActionResult> {
  const validated = validatePasswordChange(password, confirmPassword);
  if (!validated.ok) return { ok: false, error: validated.error };

  const supabase = await createSessionClient();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return { ok: false, error: "Please sign in first." };

  const { error } = await supabase.auth.updateUser({ password: validated.password });
  if (error) {
    return { ok: false, error: error.message || "Could not update password." };
  }

  return { ok: true, message: "Password updated." };
}
