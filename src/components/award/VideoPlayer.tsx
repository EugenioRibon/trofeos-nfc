"use client";

import { useRef, useState } from "react";
import { PlayIcon } from "@/components/ui/icons";
import { formatDuration } from "@/lib/format";
import styles from "./VideoPlayer.module.css";

export interface VideoPlayerProps {
  src: string;
  poster: string | null;
  width: number;
  height: number;
  durationSec: number | null;
  title: string;
  playLabel: string;
}

/**
 * Vídeo con póster y reproducción al primer toque. Sin autoplay: el sonido
 * importa. playsInline para que iOS no lo abra a pantalla completa.
 */
export function VideoPlayer({
  src,
  poster,
  width,
  height,
  durationSec,
  title,
  playLabel,
}: VideoPlayerProps) {
  const ref = useRef<HTMLVideoElement>(null);
  const [started, setStarted] = useState(false);

  const start = () => {
    const video = ref.current;
    if (!video) return;
    setStarted(true);
    void video.play().catch(() => setStarted(false));
  };

  return (
    <div className={styles.frame} style={{ aspectRatio: `${width} / ${height}` }}>
      <video
        ref={ref}
        className={styles.video}
        playsInline
        preload="metadata"
        controls={started}
        poster={poster ?? undefined}
        aria-label={title}
        onPlay={() => setStarted(true)}
      >
        <source src={src} type="video/mp4" />
      </video>
      {!started ? (
        <button type="button" className={styles.play} onClick={start}>
          <span className={styles.playRing}>
            <PlayIcon />
          </span>
          <span className={styles.playText}>
            {playLabel}
            {durationSec ? (
              <span className={styles.duration}> · {formatDuration(durationSec)}</span>
            ) : null}
          </span>
        </button>
      ) : null}
    </div>
  );
}
