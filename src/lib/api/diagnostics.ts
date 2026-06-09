import { ZodError } from "zod";

type ApiDiagnosticEvent =
  | "api_snapshot_fallback"
  | "api_snapshot_load_failed"
  | "api_snapshot_load_started"
  | "api_snapshot_load_succeeded";

type ApiDiagnosticPayload = {
  apiBaseUrl?: string;
  coverage?: string;
  elapsedMs?: number;
  errorMessage?: string;
  errorName?: string;
  reason?: string;
  validationIssues?: number;
};

function serializeError(error: unknown) {
  if (error instanceof ZodError) {
    return {
      errorMessage: "Payload da API fora do contrato esperado.",
      errorName: "ZodError",
      validationIssues: error.issues.length,
    };
  }

  if (error instanceof Error) {
    return {
      errorMessage: error.message,
      errorName: error.name,
    };
  }

  return {
    errorMessage: String(error),
    errorName: "UnknownError",
  };
}

export function logApiDiagnostic(event: ApiDiagnosticEvent, payload: ApiDiagnosticPayload = {}) {
  const entry = {
    event,
    scope: "observa-data-api",
    timestamp: new Date().toISOString(),
    ...payload,
  };

  if (event.includes("failed") || event.includes("fallback")) {
    console.warn(entry);
    return;
  }

  console.info(entry);
}

export function logApiErrorDiagnostic(
  event: ApiDiagnosticEvent,
  error: unknown,
  payload: ApiDiagnosticPayload = {},
) {
  logApiDiagnostic(event, {
    ...payload,
    ...serializeError(error),
  });
}
