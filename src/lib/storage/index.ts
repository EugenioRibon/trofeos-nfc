import { getEnv } from "@/lib/env";
import { S3Storage } from "./s3";
import type { Storage } from "./types";

export type { Storage, StoredObject, UploadTarget, ObjectInfo } from "./types";

const globalForStorage = globalThis as unknown as { storage?: Storage };

export function createStorageFromEnv(): Storage {
  const env = getEnv();
  return new S3Storage({
    endpoint: env.STORAGE_ENDPOINT,
    publicEndpoint: env.STORAGE_PUBLIC_ENDPOINT,
    region: env.STORAGE_REGION,
    bucket: env.STORAGE_BUCKET,
    accessKey: env.STORAGE_ACCESS_KEY,
    secretKey: env.STORAGE_SECRET_KEY,
    forcePathStyle: env.STORAGE_FORCE_PATH_STYLE,
  });
}

export function getStorage(): Storage {
  if (!globalForStorage.storage) globalForStorage.storage = createStorageFromEnv();
  return globalForStorage.storage;
}

/** Solo para pruebas: sustituye la implementación. */
export function setStorage(storage: Storage | undefined): void {
  globalForStorage.storage = storage;
}
