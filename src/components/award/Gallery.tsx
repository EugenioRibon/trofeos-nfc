"use client";

import { useEffect, useRef, useState } from "react";
import { CloseIcon } from "@/components/ui/icons";
import styles from "./Gallery.module.css";

export interface GalleryPhoto {
  id: string;
  src: string;
  srcSet: string;
  full: string;
  width: number;
  height: number;
  alt: string;
}

export interface GalleryProps {
  photos: GalleryPhoto[];
  heading: string;
  closeLabel: string;
}

/**
 * Galería: fila con desplazamiento y ajuste en móvil, rejilla en pantallas
 * grandes. Al tocar, visor a pantalla completa con <dialog> nativo.
 */
export function Gallery({ photos, heading, closeLabel }: GalleryProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [current, setCurrent] = useState<number | null>(null);

  const open = (index: number) => {
    setCurrent(index);
    dialogRef.current?.showModal();
  };
  const close = () => dialogRef.current?.close();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const onClose = () => setCurrent(null);
    const onKey = (e: KeyboardEvent) => {
      if (current === null) return;
      if (e.key === "ArrowRight") setCurrent((c) => (c === null ? c : (c + 1) % photos.length));
      if (e.key === "ArrowLeft")
        setCurrent((c) => (c === null ? c : (c - 1 + photos.length) % photos.length));
    };
    dialog.addEventListener("close", onClose);
    dialog.addEventListener("keydown", onKey);
    return () => {
      dialog.removeEventListener("close", onClose);
      dialog.removeEventListener("keydown", onKey);
    };
  }, [current, photos.length]);

  if (photos.length === 0) return null;
  const active = current === null ? null : photos[current];

  return (
    <section className={styles.section} aria-labelledby="gallery-heading">
      <h2 id="gallery-heading" className={`caps ${styles.heading}`}>
        {heading}
      </h2>
      <ul className={styles.track}>
        {photos.map((photo, i) => (
          <li
            key={photo.id}
            className={styles.item}
            style={{ aspectRatio: `${photo.width} / ${photo.height}` }}
          >
            <button type="button" className={styles.thumb} onClick={() => open(i)}>
              <img
                src={photo.src}
                srcSet={photo.srcSet}
                sizes="(min-width: 720px) 340px, 82vw"
                width={photo.width}
                height={photo.height}
                alt={photo.alt}
                loading={i < 2 ? "eager" : "lazy"}
                decoding="async"
              />
            </button>
          </li>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        className={styles.dialog}
        onClick={(e) => e.target === e.currentTarget && close()}
      >
        {active ? (
          <figure className={styles.figure}>
            <img src={active.full} alt={active.alt} className={styles.fullImage} />
            <figcaption className={styles.caption}>{active.alt}</figcaption>
          </figure>
        ) : null}
        <button type="button" className={styles.close} onClick={close} aria-label={closeLabel}>
          <CloseIcon />
        </button>
      </dialog>
    </section>
  );
}
