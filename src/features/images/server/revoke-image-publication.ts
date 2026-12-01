import "server-only";

import { createPhotoStorage } from "./r2";

export async function revokeImagePublication(product: { id: string; updatedAt: Date; status: string; isPublic: boolean }) {
  if (product.status !== "ACTIVE" || !product.isPublic) return;
  // Local database-only tooling can run without image storage. In production
  // absent credentials fail closed, including on an unpublish operation.
  if (process.env.APP_ENV !== "production" && !process.env.R2_BUCKET_NAME) return;
  await createPhotoStorage().revokePublication(product.id, product.updatedAt.getTime());
}
