import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { assertProductImageObjectKey } from "../domain/image-policy";
import { IMAGE_VARIANT_VERSION, imageOptimization, imageVariants, type ImageVariant, type ProductPhoto } from "../domain/image-variants";
import { publicationRevocationKey } from "./image-keys";

export type PhotoRendition = ImageVariant | "original";
type PhotoAccess = { key: string; productId?: string; publication?: number };
const photoSecret = () => process.env.R2_SECRET_ACCESS_KEY;
const sign = (payload: string, rendition: string, secret: string) =>
  createHmac("sha256", secret).update(`jombubox-photo-${IMAGE_VARIANT_VERSION}:${rendition}:${payload}`).digest();

export function photoUrl(access: PhotoAccess, rendition: PhotoRendition): string {
  const secret = photoSecret();
  if (!secret) return "";
  assertProductImageObjectKey(access.key);
  const payload = Buffer.from(JSON.stringify(access)).toString("base64url");
  return `/api/photos/${IMAGE_VARIANT_VERSION}/${payload}.${sign(payload, rendition, secret).toString("base64url")}/${rendition}`;
}

export function readPhotoUrl(version: string, token: string, rendition: string) {
  const secret = photoSecret();
  if (!secret || version !== IMAGE_VARIANT_VERSION || token.length > 1024
    || (rendition !== "original" && !imageVariants.includes(rendition as ImageVariant))) return;
  const [payload, mac, extra] = token.split(".");
  if (!payload || !mac || extra || !/^[\w-]{43}$/u.test(mac)) return;
  const expected = sign(payload, rendition, secret);
  const actual = Buffer.from(mac, "base64url");
  if (actual.length !== expected.length || !timingSafeEqual(expected, actual) || mac !== expected.toString("base64url")) return;
  try {
    const access = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as PhotoAccess;
    assertProductImageObjectKey(access.key);
    if (access.productId !== undefined) {
      publicationRevocationKey(access.productId);
      if (!Number.isSafeInteger(access.publication) || access.publication! <= 0) return;
    }
    return { ...access, rendition: rendition as PhotoRendition };
  } catch {
    return;
  }
}

export function productPhoto(
  key: string,
  alt: string,
  metadata: Record<string, unknown> | null,
  access?: { productId: string; publication: Date },
): ProductPhoto | null {
  if (!photoSecret() || metadata?.deletionPending === true) return null;
  const claims: PhotoAccess = access ? { key, productId: access.productId, publication: access.publication.getTime() } : { key };
  const url = photoUrl(claims, "original");
  const optimized = imageOptimization(metadata?.imageOptimization);
  if (!optimized) return { url, alt };

  const entries = imageVariants.flatMap((name) => {
    const variant = optimized.variants[name];
    return variant ? [{ name, url: photoUrl(claims, name), width: variant.width }] : [];
  });
  const thumbnail = entries[0]?.url;
  const catalog = entries.find(({ name }) => name === "catalog")?.url ?? thumbnail;
  const detail = entries.find(({ name }) => name === "detail")?.url ?? catalog;
  function responsiveSet(candidates: typeof entries) {
    const widths = [...new Map(candidates.map((entry) => [entry.width, entry])).values()];
    return widths.length > 1 ? widths.map((entry) => `${entry.url} ${entry.width}w`).join(", ") : undefined;
  }
  return {
    url, alt, thumbnail, catalog, detail,
    srcSet: responsiveSet(entries.filter(({ name }) => name !== "detail")),
    detailSrcSet: responsiveSet(entries.filter(({ name }) => name !== "thumbnail")),
  };
}
