import "server-only";

import { classifyDatabaseFailure, type DatabaseFailure } from "@/db/failure";
import { logServerEvent } from "@/lib/observability";

export class PublicCatalogUnavailable extends Error {
  constructor(readonly failure: DatabaseFailure) {
    super("Public catalog database unavailable");
  }
}

export function publicCatalogFallback(error: unknown): undefined {
  if (error instanceof PublicCatalogUnavailable) return undefined;
  throw error;
}

let unavailable: { failure: DatabaseFailure; until: number } | undefined;

export async function readPublicCatalog<T>(operation: string, read: () => Promise<T>): Promise<T> {
  if (unavailable && Date.now() < unavailable.until) {
    throw new PublicCatalogUnavailable(unavailable.failure);
  }

  for (let attempt = 0; ; attempt++) {
    try {
      return await read();
    } catch (error) {
      const failure = classifyDatabaseFailure(error);
      if (!failure) throw error;
      if (failure === "transient" && attempt === 0) {
        await new Promise((resolve) => setTimeout(resolve, 150 + Math.random() * 150));
        continue;
      }
      logServerEvent("warn", "public_catalog_database_unavailable", { operation, failure });
      if (failure === "quota" || failure === "suspended") {
        const cooldown = failure === "quota" ? 300_000 : 60_000;
        unavailable = { failure, until: Date.now() + cooldown };
      }
      throw new PublicCatalogUnavailable(failure);
    }
  }
}
