import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { inspectImage, optimizeImage } from "./optimize-image";

describe("write-time product image optimization", () => {
  it("rejects unrelated data, MIME mismatches and oversized decoded images", async () => {
    const encoded = await sharp({ create: { width: 1800, height: 1000, channels: 3, background: "blue" } }).jpeg().toBuffer();
    await expect(inspectImage(encoded, "image/png")).rejects.toThrow("no se puede leer");
    await expect(inspectImage(Buffer.from("ffd8ff0012345f", "hex"), "image/jpeg")).rejects.toThrow("no se puede leer");
    const oversized = await sharp({ create: { width: 17_000, height: 4, channels: 3, background: "blue" } }).png().toBuffer();
    await expect(inspectImage(oversized, "image/png")).rejects.toThrow("dimensiones");
  });

  it("rotates EXIF orientation and produces bounded, metadata-free WebP derivatives", async () => {
    const encoded = await sharp({ create: { width: 2100, height: 1400, channels: 3, background: "#486a54" } })
      .jpeg({ quality: 100 }).withMetadata({ orientation: 6 }).toBuffer();
    const result = await optimizeImage(encoded, await inspectImage(encoded, "image/jpeg"));
    expect(result.optimization.original).toEqual({ width: 1400, height: 2100, bytes: encoded.length });
    expect(result.optimization.variants).toMatchObject({
      thumbnail: { width: 213, height: 320 }, catalog: { width: 427, height: 640 }, detail: { width: 853, height: 1280 },
    });
    const info = await sharp(result.outputs.detail!).metadata();
    expect(info).toMatchObject({ format: "webp", width: 853, height: 1280 });
    expect(info.exif).toBeUndefined();
    expect(info.icc).toBeUndefined();
    expect((await sharp(encoded).metadata()).orientation).toBe(6);
  });

  it("preserves alpha and avoids upscaling or re-encoding a small WebP", async () => {
    const input = { create: { width: 560, height: 400, channels: 4 as const, background: "#486a5480" } };
    const png = await sharp(input).png().toBuffer();
    const result = await optimizeImage(png, await inspectImage(png, "image/png"));
    const dimensions = await sharp(result.outputs.thumbnail!).metadata();
    expect(dimensions).toMatchObject({ width: 320, height: 229, hasAlpha: true });
    const webp = await sharp(input).resize(80).webp().toBuffer();
    expect((await optimizeImage(webp, await inspectImage(webp, "image/webp"))).outputs).toEqual({});
  });
});
