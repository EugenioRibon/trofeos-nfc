"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { t } from "@/lib/i18n";
import { uploadWithProgress, type UploadTargetDto } from "@/lib/upload-client";
import styles from "./MediaUploader.module.css";

type Phase =
  | { kind: "uploading"; pct: number }
  | { kind: "processing" }
  | { kind: "done" }
  | { kind: "error"; message: string };

interface Item {
  id: number;
  name: string;
  phase: Phase;
}

interface Props {
  awardId: string;
  type: "VIDEO" | "PHOTO";
  accept: string;
  multiple?: boolean;
  label: string;
  hint: string;
  request: (input: {
    awardId: string;
    type: "VIDEO" | "PHOTO";
    mimeType: string;
    fileName: string;
    sizeBytes: number;
  }) => Promise<{ mediaId: string; upload: UploadTargetDto }>;
  complete: (mediaId: string) => Promise<{ status: string }>;
  status: (mediaId: string) => Promise<{ status: string; error: string | null }>;
}

/**
 * Subida directa al almacenamiento con progreso, confirmación y espera del
 * procesado. Al terminar refresca la página para mostrar el resultado.
 */
export function MediaUploader({
  awardId,
  type,
  accept,
  multiple,
  label,
  hint,
  request,
  complete,
  status,
}: Props) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Item[]>([]);
  const labels = t.mediaPanel;

  const setPhase = (id: number, phase: Phase) =>
    setItems((list) => list.map((i) => (i.id === id ? { ...i, phase } : i)));

  async function handle(file: File, id: number) {
    try {
      const { mediaId, upload } = await request({
        awardId,
        type,
        mimeType: file.type,
        fileName: file.name,
        sizeBytes: file.size,
      });
      await uploadWithProgress(upload, file, (f) =>
        setPhase(id, { kind: "uploading", pct: Math.round(f * 100) }),
      );
      await complete(mediaId);
      setPhase(id, { kind: "processing" });
      router.refresh();
      for (;;) {
        await new Promise((r) => setTimeout(r, 2000));
        const s = await status(mediaId);
        if (s.status === "READY") break;
        if (s.status === "FAILED") throw new Error(s.error ?? labels.failed);
      }
      setPhase(id, { kind: "done" });
      router.refresh();
      setTimeout(() => setItems((list) => list.filter((i) => i.id !== id)), 1500);
    } catch (err) {
      setPhase(id, {
        kind: "error",
        message: err instanceof Error ? err.message : labels.uploadError,
      });
      router.refresh();
    }
  }

  function onFiles(files: FileList | null) {
    if (!files) return;
    for (const file of Array.from(files)) {
      const id = Date.now() + Math.random();
      setItems((list) => [...list, { id, name: file.name, phase: { kind: "uploading", pct: 0 } }]);
      void handle(file, id);
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  return (
    <div className={styles.uploader}>
      <label className={styles.button}>
        <span>{label}</span>
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          className="visually-hidden"
          onChange={(e) => onFiles(e.target.files)}
        />
      </label>
      <p className={styles.hint}>{hint}</p>
      {items.length > 0 ? (
        <ul className={styles.list} aria-live="polite">
          {items.map((item) => (
            <li key={item.id} className={styles.item}>
              <span className={styles.name}>{item.name}</span>
              <span className={styles.state}>
                {item.phase.kind === "uploading" && labels.uploading(item.phase.pct)}
                {item.phase.kind === "processing" && labels.processing}
                {item.phase.kind === "done" && labels.ready}
                {item.phase.kind === "error" && item.phase.message}
              </span>
              {item.phase.kind === "uploading" ? (
                <progress className={styles.progress} max={100} value={item.phase.pct} />
              ) : item.phase.kind === "processing" ? (
                <progress className={styles.progress} />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
