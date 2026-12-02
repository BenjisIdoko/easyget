"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import { AlertCircle, Loader2, Trash2, Upload } from "lucide-react";
import { createBrowserClient } from "@/lib/supabase/browser";
import { validateImageFile } from "@/lib/admin-catalog";
import { CATEGORY_TONE_BACKDROP } from "@/lib/categories";
import type { CategoryTone } from "@/lib/types";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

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
          className={cn(
            "relative size-24 shrink-0 overflow-hidden rounded-xl border border-border",
            backdrop
          )}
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
            <div className="grid size-full place-items-center text-4xl" aria-hidden>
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
            <Button
              type="button"
              disabled={uploading}
              onClick={() => fileInputRef.current?.click()}
              className="min-h-11"
            >
              {uploading ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden /> Uploading…
                </>
              ) : (
                <>
                  <Upload className="size-4" aria-hidden /> {value ? "Replace photo" : "Upload photo"}
                </>
              )}
            </Button>

            {value && (
              <Button
                type="button"
                variant="outline"
                disabled={uploading}
                onClick={() => {
                  setError(null);
                  setPreviewFailed(false);
                  onChange(null);
                }}
                className="min-h-11 text-destructive hover:bg-red-50 hover:text-destructive"
              >
                <Trash2 className="size-4" aria-hidden /> Remove
              </Button>
            )}
          </div>
          <p className="text-xs text-muted-foreground">JPEG, PNG, or WebP · up to 2 MB.</p>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="size-4" aria-hidden />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}
    </div>
  );
}
