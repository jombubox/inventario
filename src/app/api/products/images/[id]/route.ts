import { NextResponse } from "next/server";

import { eq } from "drizzle-orm";
import { z } from "zod";
import { productImages } from "@/db/schema";
import { EntityNotFoundError } from "@/features/shared/domain/service-errors";
import { saveImageOptimization } from "@/features/images/server/save-image-optimization";
import { getDb } from "@/db";
import { requireAdmin } from "@/features/auth/server/admin-auth";
import { revalidateProductImages } from "@/features/images/server/revalidation";
import { imageErrorResponse } from "@/features/images/server/image-http";
import { deleteProductImage, updateProductImage } from "@/features/images/server/image-service";
import { createPhotoStorage, createR2Storage } from "@/features/images/server/r2";
import { consumeOperationalRateLimit } from "@/features/security/server/rate-limit";
import { getRequestId, requestIdHeaders } from "@/lib/observability";
import { assertSameOriginMutation } from "@/lib/request-security";
import { imageUpdateRequestSchema } from "@/validators/image";

type RouteContext = { params: Promise<{ id: string }> };

async function authorizeMutation(request: Request) {
  assertSameOriginMutation(request);
  await requireAdmin(request.headers);
  const db = getDb();
  await consumeOperationalRateLimit(db, { scope: "image-mutation", identity: "admin", limit: 60, windowSeconds: 600 });
  return db;
}

export async function PATCH(request: Request, context: RouteContext) {
  const requestId = getRequestId(request);
  try {
    const db = await authorizeMutation(request);
    const { id } = await context.params;
    const input = imageUpdateRequestSchema.parse(await request.json());
    const productId = await updateProductImage(db, { imageId: id, ...input });
    revalidateProductImages(productId);
    return NextResponse.json({ ok: true }, { headers: requestIdHeaders(requestId) });
  } catch (error) {
    return imageErrorResponse(error, { requestId, event: "image_update_failed" });
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const requestId = getRequestId(request);
  try {
    const db = await authorizeMutation(request);
    const { id } = await context.params;
    const productId = await deleteProductImage(db, createR2Storage(), id);
    revalidateProductImages(productId);
    return NextResponse.json({ ok: true }, { headers: requestIdHeaders(requestId) });
  } catch (error) {
    return imageErrorResponse(error, { requestId, event: "image_delete_failed" });
  }
}

export async function POST(request: Request, context: RouteContext) {
  const requestId = getRequestId(request);
  try {
    const db = await authorizeMutation(request);
    const id = z.uuid().parse((await context.params).id);
    const photo = await db.query.productImages.findFirst({ where: eq(productImages.id, id) });
    if (!photo) throw new EntityNotFoundError("La foto no existe.");
    await saveImageOptimization(db, createPhotoStorage(), photo);
    revalidateProductImages(photo.productId);
    return NextResponse.json({ ok: true }, { headers: { ...requestIdHeaders(requestId), "Cache-Control": "private, no-store" } });
  } catch (error) {
    return imageErrorResponse(error, { requestId, event: "image_optimization_failed" });
  }
}