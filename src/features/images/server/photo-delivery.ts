import "server-only";

import { UnauthorizedError } from "@/features/auth/domain/auth-errors";
import { requireAdmin } from "@/features/auth/server/admin-auth";
import { logServerError } from "@/lib/observability";
import { variantObjectKey } from "./image-keys";
import { readPhotoUrl } from "./photo-urls";
import { createPhotoStorage } from "./r2";

const noStore = "private, no-store";
const imageMimeType = (key: string) => key.endsWith(".jpg") ? "image/jpeg"
  : key.endsWith(".png") ? "image/png" : "image/webp";

export async function deliverPhoto(
  request: Request,
  { version, token, variant }: { version: string; token: string; variant: string },
) {
  const claims = readPhotoUrl(version, token, variant);
  if (!claims || new URL(request.url).search) return new Response(null, { status: 404, headers: { "Cache-Control": noStore } });
  try {
    if (!claims.productId) await requireAdmin(request.headers);
    const storage = createPhotoStorage();
    if (claims.productId && await storage.revokedThrough(claims.productId) >= claims.publication!) {
      return new Response(null, { status: 404, headers: { "Cache-Control": noStore } });
    }

    const condition = request.headers.get("if-none-match");
    const head = request.method === "HEAD";
    let key = claims.rendition === "original" ? claims.key : variantObjectKey(claims.key, claims.rendition);
    let object = await storage.stream(key, condition, head, request.signal);
    if (!object && key !== claims.key) {
      key = claims.key;
      object = await storage.stream(key, condition, head, request.signal);
    }
    if (!object) return new Response(null, { status: 404, headers: { "Cache-Control": noStore } });

    // A private browser cache may retain a public derivative but must revalidate
    // it through the revocation check on every reuse. Shared caches are excluded.
    const headers = new Headers({
      "Cache-Control": claims.productId && key !== claims.key ? "private, no-cache, must-revalidate" : noStore,
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
    });
    if (object.etag) headers.set("ETag", object.etag);
    if (object.status === 304) return new Response(null, { status: 304, headers });
    if (object.contentType !== imageMimeType(key)) {
      await object.body?.cancel();
      return new Response(null, { status: 404, headers: { "Cache-Control": noStore } });
    }
    headers.set("Content-Type", object.contentType);
    if (object.length !== undefined) {
      headers.set("Content-Length", String(object.length));
      // The Node App Router adapter can strip the framing header from streamed responses.
      headers.set("X-Photo-Content-Length", String(object.length));
    }
    return new Response(object.body ?? null, { headers });
  } catch (error) {
    if (request.signal.aborted) return new Response(null, { status: 499, headers: { "Cache-Control": noStore } });
    if (error instanceof UnauthorizedError) return new Response(null, { status: 404, headers: { "Cache-Control": noStore } });
    logServerError("product_photo_delivery_failed", error);
    return new Response(null, { status: 503, headers: { "Cache-Control": noStore } });
  }
}
