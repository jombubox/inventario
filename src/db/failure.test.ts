import { describe, expect, it } from "vitest";
import { classifyDatabaseFailure } from "./failure";

function neonError(message: string) {
  const cause = Object.assign(new Error(message), { name: "NeonDbError" });
  return new Error("Failed query", { cause });
}

describe("database failure classification", () => {
  it("recognizes the quota response even when Neon labels it retryable", () => {
    expect(classifyDatabaseFailure(neonError('Server error (HTTP status 402): {"message":"Your account or project has exceeded the quota.","neon:retryable":true}')))
      .toBe("quota");
  });

  it("identifies terminal suspension and transient HTTP failures separately", () => {
    expect(classifyDatabaseFailure(neonError("Server error (HTTP status 503): endpoint is disabled"))).toBe("suspended");
    expect(classifyDatabaseFailure(neonError("Server error (HTTP status 503): service unavailable"))).toBe("transient");
  });

  it("follows the driver transport error and does not hide application or SQL errors", () => {
    const transport = Object.assign(new Error("Error connecting to database"), {
      name: "NeonDbError",
      sourceError: new DOMException("The operation was aborted due to timeout", "TimeoutError"),
    });
    expect(classifyDatabaseFailure(new Error("Failed query", { cause: transport }))).toBe("timeout");
    expect(classifyDatabaseFailure(new Error("Failed query: select ... params: timeout expired", {
      cause: Object.assign(new Error("column does not exist"), { code: "42703" }),
    }))).toBeUndefined();
  });
});
