import { FfmpegLocalPipeline } from "./ffmpeg-local";
import type { VideoPipeline } from "./types";

export type { VideoPipeline, VideoProbe, VideoProcessInput, VideoProcessResult } from "./types";

let instance: VideoPipeline | undefined;

export function getVideoPipeline(): VideoPipeline {
  if (!instance) instance = new FfmpegLocalPipeline();
  return instance;
}

/** Solo para pruebas. */
export function setVideoPipeline(pipeline: VideoPipeline | undefined): void {
  instance = pipeline;
}
