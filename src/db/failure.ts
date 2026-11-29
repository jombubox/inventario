export type DatabaseFailure = "quota" | "suspended" | "timeout" | "transient";

export function classifyDatabaseFailure(error: unknown): DatabaseFailure | undefined {
  // Drizzle wraps driver failures and Neon wraps transport failures.
  for (let depth = 0; depth < 5 && error instanceof Error; depth++) {
    const { name, message, code, cause, sourceError } = error as Error & {
      code?: string;
      sourceError?: unknown;
    };
    if (name === "NeonDbError" && /HTTP status 402|exceeded (?:the )?quota|compute (?:time )?limit/iu.test(message)) {
      return "quota";
    }
    if (name === "NeonDbError" && /(?:compute|endpoint|project).*(?:is suspended|is disabled)|endpoint is in a disabled state/iu.test(message)) {
      return "suspended";
    }
    if (name === "TimeoutError" || code === "ETIMEDOUT" || code === "UND_ERR_CONNECT_TIMEOUT"
      || /^(?:timeout expired|connection (?:attempt )?timed out|timeout exceeded when trying to connect)\b/iu.test(message)) {
      return "timeout";
    }
    if (code && ["57P01", "57P02", "57P03", "08000", "08001", "08003", "08006", "ECONNRESET", "ECONNREFUSED", "EAI_AGAIN"].includes(code)) {
      return "transient";
    }
    if ((name === "NeonDbError" && /HTTP status (?:502|503|504)\b/iu.test(message))
      || /^(?:connection terminated unexpectedly|socket hang up)\b/iu.test(message)) {
      return "transient";
    }
    error = sourceError ?? cause;
  }
}
