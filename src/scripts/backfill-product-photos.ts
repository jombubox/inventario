import { createHash } from "node:crypto";
import { readFile, rename, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";
import { and, asc, gt, inArray, isNotNull, sql } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import type { Database } from "@/db/connection";
import * as schema from "@/db/schema";
import { assertProductImageObjectKey, MAX_IMAGE_BYTES } from "@/features/images/domain/image-policy";
import { imageOptimization, imageVariants } from "@/features/images/domain/image-variants";
import { createPhotoStorage } from "@/features/images/server/r2";
import { saveImageOptimization } from "@/features/images/server/save-image-optimization";
import { parseServerEnv } from "@/lib/env-schema";

const { values } = parseArgs({ options: {
  apply: { type: "boolean" }, bucket: { type: "string" },
  limit: { type: "string", default: "50" }, batch: { type: "string", default: "10" },
  checkpoint: { type: "string" }, after: { type: "string" },
} });

function boundedInteger(value: string, max: number) {
  const number = Number(value);
  if (!/^\d+$/u.test(value) || number < 1 || number > max) throw new Error("Invalid batch or limit.");
  return number;
}

async function retry<T>(operation: () => Promise<T>) {
  for (let attempt = 1; ; attempt++) {
    try {
      return await operation();
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } }).$metadata?.httpStatusCode;
      if (attempt === 3 || (status && status < 500 && status !== 429)) throw error;
      await new Promise((resolve) => setTimeout(resolve, 300 * 2 ** (attempt - 1)));
    }
  }
}

async function main() {
  const env = parseServerEnv(process.env);
  const limit = boundedInteger(values.limit, 1000);
  const batch = boundedInteger(values.batch, 50);
  if (values.apply && (!values.bucket || values.bucket !== env.R2_BUCKET_NAME || !values.checkpoint)) {
    throw new Error("Apply requires --bucket matching R2_BUCKET_NAME and a separate --checkpoint file.");
  }
  if (!values.apply && values.checkpoint) throw new Error("Checkpoints are written only in apply mode.");

  const dbUrl = new URL(env.DATABASE_URL);
  const target = createHash("sha256").update(JSON.stringify([
    dbUrl.host, dbUrl.pathname, env.CLOUDFLARE_ACCOUNT_ID, env.R2_BUCKET_NAME,
  ])).digest("hex");
  const imageId = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/u;
  if (values.after !== undefined && (values.apply || !imageId.test(values.after))) {
    throw new Error("--after requires a valid dry-run cursor.");
  }
  let cursor = values.after;
  if (values.checkpoint) {
    try {
      const saved = JSON.parse(await readFile(values.checkpoint, "utf8")) as { target: string; cursor: string };
      if (saved.target !== target || !imageId.test(saved.cursor)) {
        throw new Error("Checkpoint destination or cursor is invalid.");
      }
      cursor = saved.cursor;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    }
  }
  const pool = new Pool({ connectionString: env.DATABASE_URL, max: 1, connectionTimeoutMillis: 8_000, statement_timeout: 45_000 });
  const storage = createPhotoStorage(env);
  const db = drizzle(pool, { schema });
  const photos = schema.productImages;
  const summary = { scanned: 0, ready: 0, pending: 0, skipped: 0, processed: 0, knownOriginalBytes: 0,
    verifiedDerivativeBytes: 0, optimizedDerivativeBytes: 0, verificationReads: 0, plannedOriginalReads: 0,
    maximumPlannedDerivativeWrites: 0 };
  try {
    while (summary.scanned < limit) {
      const rows = await db.select().from(photos).where(and(
        inArray(photos.provider, ["CLOUDFLARE_R2", "R2"]), isNotNull(photos.storageKey),
        cursor ? gt(photos.id, cursor) : undefined,
        sql`${photos.metadata}->>'deletionPending' is distinct from 'true'`,
      )).orderBy(asc(photos.id)).limit(Math.min(batch, limit - summary.scanned));
      if (!rows.length) break;
      for (const photo of rows) {
        summary.scanned++;
        try {
          assertProductImageObjectKey(photo.storageKey!);
        } catch {
          summary.skipped++;
          console.log(JSON.stringify({ imageId: photo.id, state: "unsupported-key" }));
          await checkpoint(photo.id);
          continue;
        }
        const complete = imageOptimization(photo.metadata?.imageOptimization);
        const originalBytes = complete?.original.bytes ?? photo.metadata?.size;
        if (typeof originalBytes === "number") {
          summary.knownOriginalBytes += originalBytes;
          if (originalBytes > MAX_IMAGE_BYTES) {
            summary.skipped++;
            console.log(JSON.stringify({ imageId: photo.id, state: "unsupported-size" }));
            await checkpoint(photo.id);
            continue;
          }
        }
        let missing = !complete;
        let existingDerivatives = 0;
        for (const name of imageVariants) {
          if (complete?.variants[name] === null) continue;
          summary.verificationReads++;
          const head = await retry(() => storage.inspectDerivative(photo.storageKey!, name));
          if (head?.ContentType === "image/webp" && head.ContentLength
            && /^[a-f0-9]{64}$/u.test(head.Metadata?.sha256 ?? "")
            && (!complete || head.ContentLength === complete.variants[name]?.bytes)) {
            summary.verifiedDerivativeBytes += head.ContentLength;
            existingDerivatives++;
          } else {
            missing = true;
          }
        }
        if (!missing) {
          summary.ready++;
        } else {
          summary.pending++;
          summary.plannedOriginalReads++;
          summary.maximumPlannedDerivativeWrites += imageVariants.length;
          if (values.apply) {
            const state = await retry(() => saveImageOptimization(db as unknown as Database, storage, photo, undefined, Boolean(complete)));
            const optimized = imageOptimization(state?.imageOptimization);
            if (!optimized) throw new Error("Optimization was not recorded.");
            summary.optimizedDerivativeBytes += Object.values(optimized.variants).reduce((sum, size) => sum + (size?.bytes ?? 0), 0);
            summary.processed++;
          }
        }
        console.log(JSON.stringify({ imageId: photo.id, state: missing ? values.apply ? "processed" : "pending" : "ready", existingDerivatives }));
        await checkpoint(photo.id);
      }
    }
    console.log(JSON.stringify({ mode: values.apply ? "apply" : "dry-run", ...summary, next: cursor ?? null }));
  } finally {
    await pool.end();
  }

  async function checkpoint(id: string) {
    if (values.checkpoint) {
      const temporary = `${values.checkpoint}.tmp`;
      await writeFile(temporary, JSON.stringify({ target, cursor: id }) + "\n", { mode: 0o600 });
      await rename(temporary, values.checkpoint);
    }
    cursor = id;
  }
}

main().catch((error) => {
  // Provider errors may contain internal endpoints or object keys.
  console.error("Backfill stopped at the current image. The last completed checkpoint can be resumed.",
    error instanceof Error && [
      "Invalid batch or limit.",
      "--after requires a valid dry-run cursor.", "Checkpoint destination or cursor is invalid.",
      "Apply requires --bucket matching R2_BUCKET_NAME and a separate --checkpoint file.",
    ].includes(error.message) ? error.message : error instanceof Error ? error.name : "Unknown error");
  process.exitCode = 1;
});
