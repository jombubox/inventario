import { timingSafeEqual } from "node:crypto";
import { sql } from "drizzle-orm";

import { getDb } from "@/db";
import { classifyDatabaseFailure } from "@/db/failure";
import { getRequestId, logServerEvent, requestIdHeaders } from "@/lib/observability";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const requestId = getRequestId(request);
  const headers = { ...requestIdHeaders(requestId), "Cache-Control": "private, no-store, max-age=0" };
  const token = process.env.DATABASE_READINESS_TOKEN;
  if (!token) return Response.json({ status: "disabled" }, { status: 404, headers });

  const expected = Buffer.from(`Bearer ${token}`);
  const received = Buffer.from(request.headers.get("authorization") ?? "");
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) {
    return Response.json({ status: "unauthorized" }, { status: 401, headers });
  }

  try {
    await getDb().execute(sql`select 1`);
    return Response.json({ status: "ready" }, { headers });
  } catch (error) {
    const failure = classifyDatabaseFailure(error);
    const reason = failure ?? "unexpected_error";
    logServerEvent("error", "database_readiness_failed", { requestId, reason });
    return Response.json({ status: "unavailable", reason }, { status: failure ? 503 : 500, headers });
  }
}
