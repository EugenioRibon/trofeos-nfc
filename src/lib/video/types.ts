/**
 * Canal de procesado de vídeo. La implementación local usa ffmpeg; una
 * implementación con un servicio gestionado cumpliría el mismo contrato
 * (subir, esperar al proveedor dentro de `process`, devolver rutas locales o
 * claves) sin tocar el resto de la aplicación.
 */
export interface VideoProbe {
  durationSec: number;
  width: number;
  height: number;
}

export interface VideoProcessInput {
  /** Archivo original ya descargado. */
  inputPath: string;
  /** Carpeta temporal donde dejar los resultados. */
  workDir: string;
}

export interface VideoProcessResult {
  probe: VideoProbe;
  /** MP4 H.264/AAC optimizado para móvil, con moov al principio. */
  mobilePath: string;
  mobileWidth: number;
  mobileHeight: number;
  /** Fotograma de póster en JPEG. */
  posterPath: string;
  posterWidth: number;
  posterHeight: number;
}

export interface VideoPipeline {
  readonly name: string;
  probe(inputPath: string): Promise<VideoProbe>;
  process(input: VideoProcessInput): Promise<VideoProcessResult>;
}
