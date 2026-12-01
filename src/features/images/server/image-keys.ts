import "server-only";

import { assertProductImageObjectKey } from "../domain/image-policy";
import { IMAGE_VARIANT_VERSION, type ImageVariant } from "../domain/image-variants";

export function variantObjectKey(original: string, variant: ImageVariant): string {
  assertProductImageObjectKey(original);
  return `${original}.variants/${IMAGE_VARIANT_VERSION}/${variant}.webp`;
}

export function publicationRevocationKey(productId: string): string {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u.test(productId)) throw new Error("Invalid product ID");
  return `product-image-access/${productId}.json`;
}
