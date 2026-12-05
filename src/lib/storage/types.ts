import type { Readable } from "node:stream";

export interface UploadTarget {
  /** URL a la que el navegador hace PUT directamente. */
  url: string;
  method: "PUT";
  /** Cabeceras que el navegador debe enviar tal cual. */
  headers: Record<string, string>;
  expiresAt: Date;
}

export interface StoredObject {
  body: Readable;
  contentType: string | undefined;
  contentLength: number | undefined;
  /** Para respuestas parciales (Range): "bytes 0-1023/4096". */
  contentRange: string | undefined;
  etag: string | undefined;
  lastModified: Date | undefined;
}

export interface ObjectInfo {
  contentType: string | undefined;
  contentLength: number | undefined;
  etag: string | undefined;
  lastModified: Date | undefined;
}

/**
 * Interfaz propia de almacenamiento de archivos. La implementación S3 vale
 * para MinIO en local y para S3, R2 o B2 en producción.
 */
export interface Storage {
  ensureBucket(): Promise<void>;
  /** Permite subidas directas desde el navegador desde estos orígenes. */
  ensureCors(origins: string[]): Promise<void>;
  createUploadUrl(
    key: string,
    opts: { contentType: string; expiresInSec?: number },
  ): Promise<UploadTarget>;
  createDownloadUrl(key: string, opts?: { expiresInSec?: number }): Promise<string>;
  putObject(
    key: string,
    body: Buffer | Readable,
    opts: { contentType: string; contentLength?: number },
  ): Promise<void>;
  getObject(key: string, opts?: { range?: string }): Promise<StoredObject | null>;
  headObject(key: string): Promise<ObjectInfo | null>;
  deleteObjects(keys: string[]): Promise<void>;
  /** Descarga un objeto a un archivo local (para el procesado). */
  downloadToFile(key: string, filePath: string): Promise<void>;
  uploadFile(key: string, filePath: string, contentType: string): Promise<void>;
}
