"use client";

import { useId, useRef } from "react";
import { useTranslations } from "next-intl";
import { ImageUpIcon, Trash2Icon } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

const SIZE = 256;

/** Center-crops and resizes an image file to a 256×256 WebP data URL (PNG where WebP is unsupported). */
async function toSquareDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const side = Math.min(bitmap.width, bitmap.height);
  const canvas = document.createElement("canvas");
  canvas.width = SIZE;
  canvas.height = SIZE;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas is not available");
  context.drawImage(
    bitmap,
    (bitmap.width - side) / 2,
    (bitmap.height - side) / 2,
    side,
    side,
    0,
    0,
    SIZE,
    SIZE,
  );
  bitmap.close();
  return canvas.toDataURL("image/webp", 0.85);
}

type ImageUploadProps = {
  value: string | null;
  onChange: (value: string | null) => void;
  label: string;
  fallback: React.ReactNode;
  disabled?: boolean;
  rounded?: "md" | "full";
};

export function ImageUpload({ value, onChange, label, fallback, disabled, rounded = "md" }: ImageUploadProps) {
  const t = useTranslations("app.settings.image");
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const shape = rounded === "full" ? "rounded-full" : "rounded-lg";

  async function handleFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      onChange(await toSquareDataUrl(file));
    } catch {
      toast.error(t("failed"));
    }
  }

  return (
    <div className="flex items-center gap-4">
      <div className={`flex size-16 shrink-0 items-center justify-center overflow-hidden border bg-muted ${shape}`}>
        {value ? (
          // eslint-disable-next-line @next/next/no-img-element -- local data URL preview
          <img src={value} alt="" className="size-full object-cover" />
        ) : (
          fallback
        )}
      </div>
      <div className="grid gap-2">
        <div className="flex flex-wrap gap-2">
          <input
            ref={inputRef}
            id={inputId}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="sr-only"
            aria-label={label}
            disabled={disabled}
            onChange={handleFile}
          />
          <Button type="button" variant="outline" size="sm" disabled={disabled} onClick={() => inputRef.current?.click()}>
            <ImageUpIcon />
            {value ? t("change") : t("upload")}
          </Button>
          {value ? (
            <Button type="button" variant="ghost" size="sm" disabled={disabled} onClick={() => onChange(null)}>
              <Trash2Icon />
              {t("remove")}
            </Button>
          ) : null}
        </div>
        <p className="text-xs text-muted-foreground">{t("hint")}</p>
      </div>
    </div>
  );
}
