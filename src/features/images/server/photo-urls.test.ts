import { afterEach, describe, expect, it, vi } from "vitest";
import { photoUrl, productPhoto, readPhotoUrl } from "./photo-urls";

const key = "products/SAM-MB/13ab1a4c-ae10-4d79-8ed2-d31d85a62d70.jpg";
const productId = "5898a21f-effb-4833-9665-1fa7e6f06cbb";
const published = new Date("2026-11-30T12:00:00.000Z");

afterEach(() => vi.unstubAllEnvs());

describe("signed product photo delivery", () => {
  it("binds the exact key, public publication generation and rendition", () => {
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "local-fixture");
    const publicOriginal = photoUrl({ key, productId, publication: published.getTime() }, "original");
    const parts = publicOriginal.split("/");
    expect(readPhotoUrl(parts[3]!, parts[4]!, parts[5]!)).toEqual({
      key, productId, publication: published.getTime(), rendition: "original",
    });
    expect(readPhotoUrl(parts[3]!, parts[4]!, "catalog")).toBeUndefined();
    expect(readPhotoUrl("v2", parts[4]!, "original")).toBeUndefined();
    expect(readPhotoUrl(parts[3]!, parts[4]!.replace(/.$/u, "*"), "original")).toBeUndefined();
    const privatePhoto = photoUrl({ key }, "original").split("/");
    expect(readPhotoUrl(privatePhoto[3]!, privatePhoto[4]!, "original")).toEqual({ key, rendition: "original" });
    expect(() => photoUrl({ key: "product-image-uploads/direct.png" }, "original")).toThrow();
  });

  it("constructs original-only URLs for legacy metadata and omits photos pending deletion", () => {
    vi.stubEnv("R2_SECRET_ACCESS_KEY", "local-fixture");
    expect(productPhoto(key, "Board", null, { productId, publication: published })).toMatchObject({
      alt: "Board", url: expect.stringMatching(/\/original$/u),
    });
    expect(productPhoto(key, "Board", { deletionPending: true })).toBeNull();
  });
});
