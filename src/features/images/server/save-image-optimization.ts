import "server-only";

import { and, eq, sql } from "drizzle-orm";
import type { Database } from "@/db/connection";
import { productImages } from "@/db/schema";
import { InvalidOperationError } from "@/features/shared/domain/service-errors";
import { imageOptimization, imageVariants } from "../domain/image-variants";
import { inspectImage, nativePhotoProcessing, optimizeImage } from "@/features/images/server/optimize-image";
import type { createPhotoStorage } from "./r2";

type Storage = ReturnType<typeof createPhotoStorage>;
type Photo = Pick<typeof productImages.$inferSelect, "id" | "productId" | "storageKey" | "metadata">;

let processing = false;

export async function saveImageOptimization(db: Database, storage: Storage, photo: Photo, original?: Uint8Array, repair = false) {
  if (!nativePhotoProcessing()) throw new InvalidOperationError("La optimización de fotos no está disponible en este entorno.");
  if (processing) throw new InvalidOperationError("Ya se está optimizando una foto. Reintenta en unos segundos.");
  if (!photo.storageKey || photo.metadata?.deletionPending === true) throw new InvalidOperationError("La foto no está disponible para optimizar.");
  const key = photo.storageKey;
  processing = true;
  try {
    if (!repair && imageOptimization(photo.metadata?.imageOptimization)) return photo.metadata;
    const source = original
      ? { bytes: original, contentType: String(photo.metadata?.mimeType) }
      : await storage.readOriginal(key);
    const info = await inspectImage(source.bytes, source.contentType);
    const { optimization, outputs } = await optimizeImage(source.bytes, info);
    return await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${photo.productId}, 0))`);
      const current = await tx.query.productImages.findFirst({
        where: and(eq(productImages.id, photo.id), eq(productImages.storageKey, key)),
      });
      if (!current || current.metadata?.deletionPending === true) throw new InvalidOperationError("La foto ya no está disponible.");
      if (!repair && imageOptimization(current.metadata?.imageOptimization)) return current.metadata;
      // Persist the manifest only after every selected derivative is available.
      for (const name of imageVariants) {
        const body = outputs[name];
        if (body) await storage.putDerivative(key, name, body);
      }
      const metadata = { ...current.metadata, imageOptimization: optimization };
      await tx.update(productImages).set({ metadata }).where(eq(productImages.id, current.id));
      return metadata;
    });
  } finally {
    processing = false;
  }
}
