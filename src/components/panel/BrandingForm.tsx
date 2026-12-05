"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import { uploadWithProgress, type UploadTargetDto } from "@/lib/upload-client";
import styles from "./BrandingForm.module.css";

interface Props {
  initial: { name: string; accentColor: string; logoKey: string | null; logoUrl: string | null };
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  requestLogoUpload: (input: {
    mimeType: string;
    sizeBytes: number;
  }) => Promise<{ key: string; upload: UploadTargetDto }>;
}

export function BrandingForm({ initial, action, requestLogoUpload }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [logo, setLogo] = useState({
    key: initial.logoKey ?? "",
    url: initial.logoUrl,
    uploading: null as number | null,
    error: null as string | null,
  });
  const [color, setColor] = useState(initial.accentColor);
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const labels = t.org;

  async function upload(file: File) {
    setLogo((l) => ({ ...l, uploading: 0, error: null }));
    try {
      const { key, upload } = await requestLogoUpload({
        mimeType: file.type,
        sizeBytes: file.size,
      });
      await uploadWithProgress(upload, file, (f) =>
        setLogo((l) => ({ ...l, uploading: Math.round(f * 100) })),
      );
      setLogo({ key, url: URL.createObjectURL(file), uploading: null, error: null });
    } catch (err) {
      setLogo((l) => ({
        ...l,
        uploading: null,
        error: err instanceof Error ? err.message : t.mediaPanel.uploadError,
      }));
    }
  }

  return (
    <form action={formAction} className={styles.form}>
      <input type="hidden" name="logoKey" value={logo.key} />
      <TextField
        id="org-name"
        name="name"
        label={labels.name}
        defaultValue={initial.name}
        required
        error={errors["name"]?.[0]}
      />
      <div className={styles.colorRow}>
        <TextField
          id="org-accent"
          name="accentColor"
          label={labels.accentColor}
          hint={labels.accentHint}
          value={color}
          onChange={(e) => setColor(e.target.value)}
          pattern="^#[0-9a-fA-F]{6}$"
          error={errors["accentColor"]?.[0]}
        />
        <input
          type="color"
          aria-label={labels.accentColor}
          value={/^#[0-9a-fA-F]{6}$/.test(color) ? color : "#b08d57"}
          onChange={(e) => setColor(e.target.value)}
          className={styles.picker}
        />
        <div className={styles.swatch} style={{ background: "#0e0e10", color }} aria-hidden="true">
          <span className={styles.swatchRule} style={{ background: color }} />
          <span className={styles.swatchText}>Otorgado a</span>
        </div>
      </div>
      <div className={styles.logoRow}>
        <div className={styles.logoPreview}>{logo.url ? <img src={logo.url} alt="" /> : null}</div>
        <div>
          <label className={styles.fileLabel}>
            <span>
              {logo.uploading !== null ? t.mediaPanel.uploading(logo.uploading) : labels.uploadLogo}
            </span>
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              className="visually-hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void upload(file);
              }}
            />
          </label>
          <p className={styles.hint}>{labels.logoHint}</p>
          {logo.error ? <p className={styles.error}>{logo.error}</p> : null}
        </div>
      </div>
      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}
      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending || logo.uploading !== null}>
          {t.common.save}
        </Button>
      </div>
    </form>
  );
}
