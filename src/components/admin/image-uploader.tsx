"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { Loader2, Trash2, Upload } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase/browser";
import { validateImageFile } from "@/lib/admin-catalog";
import { CATEGORY_TONE_BACKDROP } from "@/lib/categories";
import type { CategoryTone } from "@/lib/types";

export function ImageUploader({
  value,
  onChange,
  emojiFallback,
  tone = "brand",
}: {
  value: string | null;
  onChange: (url: string | null) => void;
  emojiFallback: string;
  tone?: CategoryTone;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewFailed, setPreviewFailed] = useState(false);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // Reset input so re-selecting the same file triggers onChange again.
    e.target.value = "";
    if (!file) return;

    setError(null);
    const check = validateImageFile({ type: file.type, size: file.size });
    if (!check.ok) {
      setError(check.error);
      return;
    }

    setUploading(true);
    try {
      const supabase = createBrowserClient();
      const id =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : String(Math.random()).slice(2);
      const path = `products/${Date.now()}-${id}.${check.ext}`;

      const { error: uploadError } = await supabase.storage
        .from("product-images")
        .upload(path, file, {
          contentType: file.type,
          cacheControl: "31536000",
          upsert: false,
        });

      if (uploadError) {
        setError(`Upload failed: ${uploadError.message}`);
        return;
      }

      const { data } = supabase.storage.from("product-images").getPublicUrl(path);
      setPreviewFailed(false);
      onChange(data.publicUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not upload image.");
    } finally {
      setUploading(false);
    }
  }

  const backdrop = CATEGORY_TONE_BACKDROP[tone] ?? "bg-brand-light";

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-4">
        <div
          className={`relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl ring-1 ring-border ${backdrop}`}
        >
          {value && !previewFailed ? (
            <Image
              src={value}
              alt="Product preview"
              fill
              sizes="96px"
              className="object-cover"
              onError={() => setPreviewFailed(true)}
            />
          ) : (
            <div className="grid h-full w-full place-items-center text-4xl" aria-hidden>
              {emojiFallback || "🛍️"}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="sr-only"
          />
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="press inline-flex min-h-11 items-center gap-2 rounded-full bg-ink px-4 text-xs font-semibold text-white hover:bg-brand-dark disabled:opacity-60"
            >
              {uploading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Uploading…
                </>
              ) : (
                <>
                  <Upload className="h-4 w-4" aria-hidden /> {value ? "Replace photo" : "Upload photo"}
                </>
              )}
            </button>

            {value && (
              <button
                type="button"
                disabled={uploading}
                onClick={() => {
                  setError(null);
                  setPreviewFailed(false);
                  onChange(null);
                }}
                className="press inline-flex min-h-11 items-center gap-1.5 rounded-full bg-background px-4 text-xs font-semibold text-danger ring-1 ring-border hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden /> Remove
              </button>
            )}
          </div>
          <p className="text-xs text-muted">JPEG, PNG, or WebP · up to 2 MB.</p>
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-2xl bg-red-50 px-3.5 py-2.5 text-xs font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
