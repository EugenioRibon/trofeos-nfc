import { createReadStream, createWriteStream } from "node:fs";
import { stat } from "node:fs/promises";
import { pipeline } from "node:stream/promises";
import type { Readable } from "node:stream";
import {
  CreateBucketCommand,
  DeleteObjectsCommand,
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutBucketCorsCommand,
  PutObjectCommand,
  S3Client,
  S3ServiceException,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import type { ObjectInfo, Storage, StoredObject, UploadTarget } from "./types";

export interface S3StorageConfig {
  endpoint: string;
  /** Endpoint visible desde el navegador para URLs firmadas de subida. */
  publicEndpoint?: string;
  region: string;
  bucket: string;
  accessKey: string;
  secretKey: string;
  forcePathStyle: boolean;
}

const DEFAULT_UPLOAD_TTL_SEC = 15 * 60;
const DEFAULT_DOWNLOAD_TTL_SEC = 10 * 60;

function isNotFound(err: unknown): boolean {
  return (
    err instanceof S3ServiceException &&
    (err.name === "NotFound" || err.name === "NoSuchKey" || err.$metadata.httpStatusCode === 404)
  );
}

export class S3Storage implements Storage {
  private readonly client: S3Client;
  /** Cliente que firma con el endpoint público (el que usa el navegador). */
  private readonly publicClient: S3Client;
  private readonly bucket: string;

  constructor(private readonly config: S3StorageConfig) {
    const base = {
      region: config.region,
      credentials: { accessKeyId: config.accessKey, secretAccessKey: config.secretKey },
      forcePathStyle: config.forcePathStyle,
    };
    this.client = new S3Client({ ...base, endpoint: config.endpoint });
    this.publicClient =
      config.publicEndpoint && config.publicEndpoint !== config.endpoint
        ? new S3Client({ ...base, endpoint: config.publicEndpoint })
        : this.client;
    this.bucket = config.bucket;
  }

  async ensureBucket(): Promise<void> {
    try {
      await this.client.send(new HeadBucketCommand({ Bucket: this.bucket }));
      return;
    } catch (err) {
      if (!isNotFound(err)) throw err;
    }
    await this.client.send(new CreateBucketCommand({ Bucket: this.bucket }));
  }

  async ensureCors(origins: string[]): Promise<void> {
    await this.client.send(
      new PutBucketCorsCommand({
        Bucket: this.bucket,
        CORSConfiguration: {
          CORSRules: [
            {
              AllowedOrigins: origins,
              AllowedMethods: ["PUT", "GET", "HEAD"],
              AllowedHeaders: ["*"],
              ExposeHeaders: ["ETag"],
              MaxAgeSeconds: 3600,
            },
          ],
        },
      }),
    );
  }

  async createUploadUrl(
    key: string,
    opts: { contentType: string; expiresInSec?: number },
  ): Promise<UploadTarget> {
    const expiresIn = opts.expiresInSec ?? DEFAULT_UPLOAD_TTL_SEC;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: opts.contentType,
    });
    const url = await getSignedUrl(this.publicClient, command, { expiresIn });
    return {
      url,
      method: "PUT",
      headers: { "Content-Type": opts.contentType },
      expiresAt: new Date(Date.now() + expiresIn * 1000),
    };
  }

  async createDownloadUrl(key: string, opts?: { expiresInSec?: number }): Promise<string> {
    const command = new GetObjectCommand({ Bucket: this.bucket, Key: key });
    return getSignedUrl(this.publicClient, command, {
      expiresIn: opts?.expiresInSec ?? DEFAULT_DOWNLOAD_TTL_SEC,
    });
  }

  async putObject(
    key: string,
    body: Buffer | Readable,
    opts: { contentType: string; contentLength?: number },
  ): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: opts.contentType,
        ContentLength: opts.contentLength,
      }),
    );
  }

  async getObject(key: string, opts?: { range?: string }): Promise<StoredObject | null> {
    try {
      const res = await this.client.send(
        new GetObjectCommand({ Bucket: this.bucket, Key: key, Range: opts?.range }),
      );
      if (!res.Body) return null;
      return {
        body: res.Body as Readable,
        contentType: res.ContentType,
        contentLength: res.ContentLength,
        contentRange: res.ContentRange,
        etag: res.ETag,
        lastModified: res.LastModified,
      };
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async headObject(key: string): Promise<ObjectInfo | null> {
    try {
      const res = await this.client.send(new HeadObjectCommand({ Bucket: this.bucket, Key: key }));
      return {
        contentType: res.ContentType,
        contentLength: res.ContentLength,
        etag: res.ETag,
        lastModified: res.LastModified,
      };
    } catch (err) {
      if (isNotFound(err)) return null;
      throw err;
    }
  }

  async deleteObjects(keys: string[]): Promise<void> {
    if (keys.length === 0) return;
    // La API admite hasta 1000 claves por petición.
    for (let i = 0; i < keys.length; i += 1000) {
      const chunk = keys.slice(i, i + 1000);
      await this.client.send(
        new DeleteObjectsCommand({
          Bucket: this.bucket,
          Delete: { Objects: chunk.map((Key) => ({ Key })), Quiet: true },
        }),
      );
    }
  }

  async downloadToFile(key: string, filePath: string): Promise<void> {
    const obj = await this.getObject(key);
    if (!obj) throw new Error(`Objeto no encontrado en el almacenamiento: ${key}`);
    await pipeline(obj.body, createWriteStream(filePath));
  }

  async uploadFile(key: string, filePath: string, contentType: string): Promise<void> {
    const { size } = await stat(filePath);
    await this.putObject(key, createReadStream(filePath), { contentType, contentLength: size });
  }
}
