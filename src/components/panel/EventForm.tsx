"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/Button";
import { TextField } from "@/components/ui/Field";
import { Notice } from "@/components/ui/Notice";
import type { ActionState } from "@/lib/action-result";
import { t } from "@/lib/i18n";
import { uploadWithProgress, type UploadTargetDto } from "@/lib/upload-client";
import styles from "./EventForm.module.css";

export interface EventFormValues {
  name: string;
  edition: string;
  date: string; // YYYY-MM-DD
  venue: string;
  sponsors: { id?: string; name: string; logoKey?: string; logoUrl?: string }[];
}

interface Props {
  initial: EventFormValues;
  action: (prev: ActionState, data: FormData) => Promise<ActionState>;
  submitLabel: string;
  requestLogoUpload: (input: {
    mimeType: string;
    sizeBytes: number;
  }) => Promise<{ key: string; upload: UploadTargetDto }>;
}

type SponsorRow = EventFormValues["sponsors"][number] & {
  localId: number;
  uploading?: number;
  error?: string;
};

export function EventForm({ initial, action, submitLabel, requestLogoUpload }: Props) {
  const [state, formAction, pending] = useActionState(action, null);
  const [sponsors, setSponsors] = useState<SponsorRow[]>(() =>
    initial.sponsors.map((s, i) => ({ ...s, localId: i })),
  );
  const errors = state && !state.ok ? (state.fieldErrors ?? {}) : {};
  const labels = t.event;

  const update = (localId: number, patch: Partial<SponsorRow>) =>
    setSponsors((rows) => rows.map((r) => (r.localId === localId ? { ...r, ...patch } : r)));

  async function uploadLogo(localId: number, file: File) {
    update(localId, { uploading: 0, error: undefined });
    try {
      const { key, upload } = await requestLogoUpload({
        mimeType: file.type,
        sizeBytes: file.size,
      });
      await uploadWithProgress(upload, file, (f) =>
        update(localId, { uploading: Math.round(f * 100) }),
      );
      update(localId, { logoKey: key, logoUrl: URL.createObjectURL(file), uploading: undefined });
    } catch (err) {
      update(localId, {
        uploading: undefined,
        error: err instanceof Error ? err.message : t.mediaPanel.uploadError,
      });
    }
  }

  return (
    <form action={formAction} className={styles.form}>
      <div className={styles.grid}>
        <TextField
          id="name"
          name="name"
          label={labels.name}
          defaultValue={initial.name}
          required
          error={errors["name"]?.[0]}
        />
        <TextField
          id="edition"
          name="edition"
          label={labels.edition}
          hint={labels.editionHint}
          defaultValue={initial.edition}
          error={errors["edition"]?.[0]}
        />
        <TextField
          id="date"
          name="date"
          type="date"
          label={labels.date}
          defaultValue={initial.date}
          required
          error={errors["date"]?.[0]}
        />
        <TextField
          id="venue"
          name="venue"
          label={labels.venue}
          defaultValue={initial.venue}
          error={errors["venue"]?.[0]}
        />
      </div>

      <fieldset className={styles.sponsors}>
        <legend className={styles.legend}>{labels.sponsors}</legend>
        {sponsors.map((s, i) => (
          <div key={s.localId} className={styles.sponsorRow}>
            <input type="hidden" name={`sponsors[${i}].id`} value={s.id ?? ""} />
            <input type="hidden" name={`sponsors[${i}].logoKey`} value={s.logoKey ?? ""} />
            <div className={styles.sponsorLogo}>
              {s.logoUrl ? (
                <img src={s.logoUrl} alt="" />
              ) : (
                <span className={styles.logoPlaceholder} aria-hidden="true" />
              )}
            </div>
            <TextField
              id={`sponsor-name-${s.localId}`}
              name={`sponsors[${i}].name`}
              label={labels.sponsorName}
              defaultValue={s.name}
              onChange={(e) => update(s.localId, { name: e.target.value })}
            />
            <div className={styles.sponsorActions}>
              <label className={styles.fileLabel}>
                <span>
                  {s.uploading !== undefined
                    ? t.mediaPanel.uploading(s.uploading)
                    : labels.sponsorLogo}
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  className="visually-hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void uploadLogo(s.localId, file);
                  }}
                />
              </label>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => setSponsors((rows) => rows.filter((r) => r.localId !== s.localId))}
              >
                {labels.removeSponsor}
              </Button>
            </div>
            {s.error ? <p className={styles.rowError}>{s.error}</p> : null}
          </div>
        ))}
        <div>
          <Button
            size="sm"
            onClick={() => setSponsors((rows) => [...rows, { localId: Date.now(), name: "" }])}
          >
            {labels.addSponsor}
          </Button>
        </div>
      </fieldset>

      {state && !state.ok ? <Notice tone="error">{state.message}</Notice> : null}
      {state?.ok && state.message ? <Notice tone="success">{state.message}</Notice> : null}

      <div className={styles.submit}>
        <Button type="submit" variant="primary" disabled={pending}>
          {submitLabel}
        </Button>
      </div>
    </form>
  );
}
