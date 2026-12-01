import "server-only";

import { CopyObjectCommand, DeleteObjectCommand, GetObjectCommand, HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createHash } from "node:crypto";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";

import { assertProductImageObjectKey } from "@/features/images/domain/image-policy";
import { R2ConfigurationError, R2StorageError } from "@/features/images/server/r2-errors";
import type { ServerEnv } from "@/lib/env";
import { getServerEnv } from "@/lib/env";
import { logServerError } from "@/lib/observability";
import { publicationRevocationKey, variantObjectKey } from "./image-keys";
import { imageVariants, type ImageVariant } from "../domain/image-variants";
import { assertTemporaryImageKey } from "./upload-authorization";
import { MAX_IMAGE_BYTES } from "@/features/images/domain/image-policy";

export type R2PutObject = {
  objectKey: string;
  body: Uint8Array;
  contentType: string;
};

export interface ImageStorage {
  deleteDerivatives?(objectKey: string): Promise<void>;
  putObject(input: R2PutObject): Promise<void>;
  deleteObject(objectKey: string): Promise<void>;
}

export interface DirectImageStorage extends ImageStorage {
  authorizePut(objectKey: string, contentType: string, expiresIn: number): Promise<string>;
  inspectTemporary(objectKey: string): Promise<{ size: number; contentType: string; etag: string }>;
  readTemporary(objectKey: string, etag: string): Promise<Uint8Array>;
  copyTemporary(objectKey: string, finalKey: string, etag: string): Promise<void>;
  deleteTemporary(objectKey: string): Promise<void>;
}

function getR2StorageConfig(environment: ServerEnv) {
  const required = {
    CLOUDFLARE_ACCOUNT_ID: environment.CLOUDFLARE_ACCOUNT_ID,
    R2_ACCESS_KEY_ID: environment.R2_ACCESS_KEY_ID,
    R2_SECRET_ACCESS_KEY: environment.R2_SECRET_ACCESS_KEY,
    R2_BUCKET_NAME: environment.R2_BUCKET_NAME,
  };
  const missing = Object.entries(required)
    .filter(([, value]) => !value)
    .map(([key]) => key);
  if (missing.length > 0) {
    throw new R2ConfigurationError(`R2 no está configurado. Faltan: ${missing.join(", ")}.`);
  }

  const accountId = required.CLOUDFLARE_ACCOUNT_ID!;
  const localEndpoint = environment.APP_ENV !== "production" && /^https?:\/\//u.test(accountId);
  return {
    bucketName: required.R2_BUCKET_NAME!,
    endpoint: localEndpoint
      ? accountId.replace(/\/+$/u, "")
      : `https://${accountId}.r2.cloudflarestorage.com`,
    accessKeyId: required.R2_ACCESS_KEY_ID!,
    secretAccessKey: required.R2_SECRET_ACCESS_KEY!,
  };
}

function connectR2(environment: ServerEnv) {
  const config = getR2StorageConfig(environment);
  const client = new S3Client({
    region: "auto",
    endpoint: config.endpoint,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    requestHandler: { requestTimeout: 8_000 },
    maxAttempts: 2,
    credentials: {
      accessKeyId: config.accessKeyId,
      secretAccessKey: config.secretAccessKey,
    },
  });

  return { client, bucketName: config.bucketName };
}

export function createR2Storage(environment: ServerEnv = getServerEnv()): DirectImageStorage {
  const { client, bucketName } = connectR2(environment);

  return {
    async authorizePut(objectKey, contentType, expiresIn) {
      assertTemporaryImageKey(objectKey);
      return getSignedUrl(client, new PutObjectCommand({ Bucket: bucketName, Key: objectKey, ContentType: contentType }), {
        expiresIn, signableHeaders: new Set(["content-type"]),
      });
    },
    async inspectTemporary(objectKey) {
      assertTemporaryImageKey(objectKey);
      const head = await client.send(new HeadObjectCommand({ Bucket: bucketName, Key: objectKey }));
      return { size: head.ContentLength ?? 0, contentType: head.ContentType ?? "", etag: head.ETag ?? "" };
    },
    async readTemporary(objectKey, etag) {
      assertTemporaryImageKey(objectKey);
      const object = await client.send(new GetObjectCommand({ Bucket: bucketName, Key: objectKey, IfMatch: etag }));
      if (!object.Body || !object.ContentLength || object.ContentLength > MAX_IMAGE_BYTES) {
        (object.Body as { destroy?: () => void } | undefined)?.destroy?.();
        throw new R2StorageError("La imagen de R2 tiene un tamaño no válido.");
      }
      // Bounded server-side verification read, never a browser-to-application image body.
      const chunks: Uint8Array[] = []; let size = 0;
      for await (const chunk of object.Body as AsyncIterable<Uint8Array>) {
        size += chunk.byteLength;
        if (size > MAX_IMAGE_BYTES) throw new R2StorageError("La imagen supera 10 MB.");
        chunks.push(chunk);
      }
      return Buffer.concat(chunks);
    },
    async copyTemporary(objectKey, finalKey, etag) {
      assertTemporaryImageKey(objectKey); assertProductImageObjectKey(finalKey);
      await client.send(new CopyObjectCommand({ Bucket: bucketName, Key: finalKey,
        CopySource: `${bucketName}/${objectKey}`, CopySourceIfMatch: etag }));
    },
    async deleteTemporary(objectKey) {
      assertTemporaryImageKey(objectKey);
      await client.send(new DeleteObjectCommand({ Bucket: bucketName, Key: objectKey }));
    },
    async putObject({ objectKey, body, contentType }) {
      assertProductImageObjectKey(objectKey);
      try {
        await client.send(
          new PutObjectCommand({
            Bucket: bucketName,
            Key: objectKey,
            Body: body,
            ContentType: contentType,
          }),
        );
      } catch (error) {
        logServerError("r2_image_upload_failed", error, { objectKey });
        throw new R2StorageError("R2 no pudo guardar la imagen. Intenta de nuevo.");
      }
    },

    async deleteDerivatives(objectKey) {
      await removeDerivatives(client, bucketName, objectKey);
    },
    async deleteObject(objectKey) {
      assertProductImageObjectKey(objectKey);
      try {
        await client.send(
          new DeleteObjectCommand({ Bucket: bucketName, Key: objectKey }),
        );
      } catch (error) {
        logServerError("r2_image_delete_failed", error, { objectKey });
        throw new R2StorageError("R2 no pudo eliminar la imagen. Intenta de nuevo.");
      }
    },
  };
}

async function removeDerivatives(client: S3Client, Bucket: string, original: string) {
  for (const name of imageVariants) {
    await client.send(new DeleteObjectCommand({ Bucket, Key: variantObjectKey(original, name) }));
  }
}

function statusCode(error: unknown): number | undefined {
  return (error as { $metadata?: { httpStatusCode?: number } } | undefined)?.$metadata?.httpStatusCode;
}

export function createPhotoStorage(environment: ServerEnv = getServerEnv()) {
  const { client, bucketName: Bucket } = connectR2(environment);
  return {
    async revokedThrough(productId: string): Promise<number> {
      try {
        const marker = await client.send(new HeadObjectCommand({ Bucket, Key: publicationRevocationKey(productId) }));
        const value = Number(marker.Metadata?.through);
        if (!Number.isSafeInteger(value) || value <= 0) throw new R2StorageError("El registro de acceso de la foto no es válido.");
        return value;
      } catch (error) {
        if (statusCode(error) === 404) return 0;
        throw error;
      }
    },
    async revokePublication(productId: string, through: number) {
      await client.send(new PutObjectCommand({
        Bucket, Key: publicationRevocationKey(productId), Body: "{}",
        Metadata: { through: String(through) }, CacheControl: "private, no-store",
        ContentType: "application/json",
      }));
    },
    async stream(Key: string, condition: string | null, head: boolean, abortSignal: AbortSignal) {
      const IfNoneMatch = condition && /^(?:W\/)?"[\w-]{1,128}"$/u.test(condition)
        ? condition.replace(/^W\//u, "") : undefined;
      try {
        const input = { Bucket, Key, IfNoneMatch };
        const object = head
          ? await client.send(new HeadObjectCommand(input), { abortSignal })
          : await client.send(new GetObjectCommand(input), { abortSignal });
        return {
          status: 200, etag: object.ETag, contentType: object.ContentType, length: object.ContentLength,
          body: "Body" in object ? object.Body?.transformToWebStream() : undefined,
        };
      } catch (error) {
        if (statusCode(error) === 404) return null;
        if (statusCode(error) === 304 && IfNoneMatch) return { status: 304, etag: IfNoneMatch };
        throw error;
      }
    },
    async readOriginal(Key: string) {
      assertProductImageObjectKey(Key);
      const response = await client.send(new GetObjectCommand({ Bucket, Key }), { abortSignal: AbortSignal.timeout(15_000) });
      const stream = response.Body?.transformToWebStream();
      if (!stream || !response.ContentLength || response.ContentLength > MAX_IMAGE_BYTES) {
        await stream?.cancel();
        throw new R2StorageError("La imagen de R2 tiene un tamaño no válido.");
      }
      const reader = stream.getReader();
      const bytes = Buffer.alloc(response.ContentLength);
      let offset = 0;
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          if (offset + value.byteLength > bytes.byteLength) throw new R2StorageError("El tamaño de la imagen cambió.");
          bytes.set(value, offset);
          offset += value.byteLength;
        }
      } finally {
        await reader.cancel();
      }
      if (offset !== bytes.byteLength) throw new R2StorageError("El tamaño de la imagen cambió.");
      return { bytes, contentType: response.ContentType ?? "" };
    },
    async inspectDerivative(original: string, name: ImageVariant) {
      try {
        return await client.send(new HeadObjectCommand({ Bucket, Key: variantObjectKey(original, name) }));
      } catch (error) {
        if (statusCode(error) === 404) return null;
        throw error;
      }
    },
    async putDerivative(original: string, name: ImageVariant, body: Uint8Array) {
      const Key = variantObjectKey(original, name);
      const hash = createHash("sha256").update(body).digest("hex");
      try {
        await client.send(new PutObjectCommand({
          Bucket, Key, Body: body, IfNoneMatch: "*", ContentType: "image/webp",
          ContentMD5: createHash("md5").update(body).digest("base64"),
          CacheControl: "private, no-store", Metadata: { sha256: hash },
        }));
      } catch (error) {
        if (statusCode(error) !== 412) throw error;
        const existing = await client.send(new HeadObjectCommand({ Bucket, Key }));
        if (existing.ContentType !== "image/webp" || existing.ContentLength !== body.byteLength
          || existing.Metadata?.sha256 !== hash) throw new R2StorageError("La variante existente no coincide con la foto optimizada.");
      }
    },

  };
}