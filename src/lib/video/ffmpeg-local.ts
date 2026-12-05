import { execFile } from "node:child_process";
import { createRequire } from "node:module";
import path from "node:path";
import { promisify } from "node:util";
import type { VideoPipeline, VideoProbe, VideoProcessInput, VideoProcessResult } from "./types";

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);

/** Rutas de los binarios: variable de entorno o los paquetes npm. */
export function resolveFfmpegBinaries(): { ffmpeg: string; ffprobe: string } {
  const ffmpeg = process.env.FFMPEG_PATH || (require("ffmpeg-static") as string);
  const ffprobe = process.env.FFPROBE_PATH || (require("ffprobe-static") as { path: string }).path;
  if (!ffmpeg || !ffprobe) throw new Error("No se encuentran los binarios de ffmpeg/ffprobe.");
  return { ffmpeg, ffprobe };
}

export const MOBILE_MAX_WIDTH = 1280;
export const MOBILE_MAX_HEIGHT = 1280;
const POSTER_MAX_WIDTH = 1280;

function even(n: number): number {
  return Math.max(2, Math.round(n / 2) * 2);
}

/** Escala para que quepa en el máximo sin deformar, con dimensiones pares. */
export function fitWithin(width: number, height: number, maxW: number, maxH: number) {
  const ratio = Math.min(1, maxW / width, maxH / height);
  return { width: even(width * ratio), height: even(height * ratio) };
}

interface FfprobeOutput {
  streams?: Array<{
    codec_type?: string;
    width?: number;
    height?: number;
    side_data_list?: Array<{ rotation?: number }>;
    tags?: { rotate?: string };
  }>;
  format?: { duration?: string };
}

export class FfmpegLocalPipeline implements VideoPipeline {
  readonly name = "ffmpeg-local";
  private readonly bin: { ffmpeg: string; ffprobe: string };

  constructor(bin = resolveFfmpegBinaries()) {
    this.bin = bin;
  }

  async probe(inputPath: string): Promise<VideoProbe> {
    const { stdout } = await execFileAsync(this.bin.ffprobe, [
      "-v",
      "error",
      "-show_entries",
      "format=duration:stream=codec_type,width,height,side_data_list:stream_tags=rotate",
      "-of",
      "json",
      inputPath,
    ]);
    const data = JSON.parse(stdout) as FfprobeOutput;
    const video = data.streams?.find((s) => s.codec_type === "video");
    if (!video?.width || !video.height)
      throw new Error("El archivo no contiene una pista de vídeo.");
    // Vídeos grabados en vertical con metadato de rotación: ffmpeg los gira al
    // transcodificar, así que las dimensiones efectivas se intercambian.
    const rotation =
      Math.abs(Number(video.tags?.rotate ?? video.side_data_list?.[0]?.rotation ?? 0)) % 180;
    const [width, height] =
      rotation === 90 ? [video.height, video.width] : [video.width, video.height];
    return { durationSec: Number(data.format?.duration ?? 0), width, height };
  }

  async process(input: VideoProcessInput): Promise<VideoProcessResult> {
    const probe = await this.probe(input.inputPath);
    const mobile = fitWithin(probe.width, probe.height, MOBILE_MAX_WIDTH, MOBILE_MAX_HEIGHT);
    const poster = fitWithin(probe.width, probe.height, POSTER_MAX_WIDTH, POSTER_MAX_WIDTH);
    const mobilePath = path.join(input.workDir, "mobile.mp4");
    const posterPath = path.join(input.workDir, "poster.jpg");

    await execFileAsync(
      this.bin.ffmpeg,
      [
        "-y",
        "-i",
        input.inputPath,
        "-vf",
        `scale=${mobile.width}:${mobile.height}`,
        "-c:v",
        "libx264",
        "-preset",
        "medium",
        "-crf",
        "23",
        "-profile:v",
        "high",
        "-level",
        "4.0",
        "-pix_fmt",
        "yuv420p",
        "-c:a",
        "aac",
        "-b:a",
        "128k",
        "-ac",
        "2",
        "-movflags",
        "+faststart",
        mobilePath,
      ],
      { maxBuffer: 16 * 1024 * 1024 },
    );

    // Póster: un fotograma al segundo 1 (o al inicio si el vídeo es más corto).
    const at = Math.min(1, Math.max(0, probe.durationSec - 0.1));
    await execFileAsync(
      this.bin.ffmpeg,
      [
        "-y",
        "-ss",
        String(at),
        "-i",
        input.inputPath,
        "-frames:v",
        "1",
        "-vf",
        `scale=${poster.width}:${poster.height}`,
        "-q:v",
        "3",
        posterPath,
      ],
      { maxBuffer: 16 * 1024 * 1024 },
    );

    return {
      probe,
      mobilePath,
      mobileWidth: mobile.width,
      mobileHeight: mobile.height,
      posterPath,
      posterWidth: poster.width,
      posterHeight: poster.height,
    };
  }
}
