export const IMAGE_VARIANT_VERSION = "v1";
export const imageVariantSettings = {
  thumbnail: { edge: 320, quality: 80 },
  catalog: { edge: 640, quality: 82 },
  detail: { edge: 1280, quality: 88 },
} as const;

export type ImageVariant = keyof typeof imageVariantSettings;
export const imageVariants = Object.keys(imageVariantSettings) as ImageVariant[];

export type VariantDimensions = { width: number; height: number; bytes: number };
export type ImageOptimization = {
  version: typeof IMAGE_VARIANT_VERSION;
  original: VariantDimensions;
  variants: Partial<Record<ImageVariant, VariantDimensions | null>>;
};

export type ProductPhoto = {
  url: string;
  alt: string;
  thumbnail?: string;
  catalog?: string;
  detail?: string;
  srcSet?: string;
  detailSrcSet?: string;
};

export function imageOptimization(value: unknown): ImageOptimization | undefined {
  if (!value || typeof value !== "object") return;
  const entry = value as Partial<ImageOptimization>;
  const valid = (size: VariantDimensions | null | undefined) => size
    && [size.width, size.height, size.bytes].every((number) => Number.isSafeInteger(number) && number > 0);
  if (entry.version !== IMAGE_VARIANT_VERSION || !valid(entry.original) || !entry.variants || typeof entry.variants !== "object"
    || !imageVariants.every((name) => name in entry.variants! && (entry.variants![name] === null || valid(entry.variants![name])))) return;
  return entry as ImageOptimization;
}
