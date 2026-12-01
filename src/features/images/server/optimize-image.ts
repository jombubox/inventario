import "server-only";

import type { Metadata } from "sharp";
import { InvalidOperationError } from "@/features/shared/domain/service-errors";
import { MAX_IMAGE_BYTES, assertSafeImageDescription, imageSignatureHex } from "../domain/image-policy";
import {
  IMAGE_VARIANT_VERSION, imageVariantSettings, imageVariants,
  type ImageOptimization, type ImageVariant,
} from "../domain/image-variants";

const maxPixels = 32_000_000;
const maxEdge = 16_384;
const options = { limitInputPixels: maxPixels, failOn: "warning", sequentialRead: true } as const;
export const nativePhotoProcessing = () => process.env.JOMBOBOX_DISABLE_PHOTO_OPTIMIZATION !== "true" && !("caches" in globalThis);
const imageFormats: Record<string, string> = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" };

export async function inspectImage(bytes: Uint8Array, contentType: string): Promise<Metadata> {
  if (!bytes.byteLength || bytes.byteLength > MAX_IMAGE_BYTES) throw new InvalidOperationError("Cada imagen debe pesar como máximo 10 MB.");
  const format = imageFormats[contentType];
  const signature = imageSignatureHex(bytes);
  const { default: sharp } = await import("sharp");
  let metadata: Metadata;
  try {
    assertSafeImageDescription({ filename: `foto.${format}`, mimeType: contentType, size: bytes.byteLength, signatureHex: signature });
    metadata = await sharp(bytes, options).metadata();
  } catch {
    throw new InvalidOperationError("La foto no se puede leer o sus dimensiones son demasiado grandes.");
  }
  if (metadata.format !== imageFormats[contentType] || !metadata.width || !metadata.height
    || Math.max(metadata.width, metadata.height) > maxEdge
    || metadata.width * metadata.height > maxPixels) {
    throw new InvalidOperationError("El formato o las dimensiones de la foto no son válidos.");
  }
  return metadata;
}

export async function optimizeImage(bytes: Uint8Array, metadata: Metadata) {
  const { default: sharp } = await import("sharp");
  const { width, height } = metadata.autoOrient;
  const optimization: ImageOptimization = {
    version: IMAGE_VARIANT_VERSION,
    original: { width, height, bytes: bytes.byteLength },
    variants: {},
  };
  const outputs: Partial<Record<ImageVariant, Buffer>> = {};
  // An animated original must remain animated. For stills, derive only when
  // both the requested size and the encoded bytes justify a new object.
  for (const name of [...imageVariants].reverse()) {
    const { edge, quality } = imageVariantSettings[name];
    if ((metadata.pages ?? 1) > 1
      || (Math.max(width, height) <= edge && metadata.format === "webp")) {
      optimization.variants[name] = null;
      continue;
    }
    const { data, info } = await sharp(bytes, options).autoOrient().toColourspace("srgb")
      .resize({ width: edge, height: edge, fit: "inside", withoutEnlargement: true })
      .webp({ quality, alphaQuality: 100 }).timeout({ seconds: 4 }).toBuffer({ resolveWithObject: true });
    const alreadyAvailable = imageVariants.some((candidate) => {
      const prior = optimization.variants[candidate];
      return prior?.width === info.width && prior.height === info.height && prior.bytes <= data.byteLength;
    });
    if (alreadyAvailable || data.byteLength >= bytes.byteLength * 0.95) {
      optimization.variants[name] = null;
      continue;
    }
    optimization.variants[name] = { width: info.width, height: info.height, bytes: data.byteLength };
    outputs[name] = data;
  }
  return { optimization, outputs };
}
