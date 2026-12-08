export class ChatApiError extends Error {
  status?: number;
  providerMessage?: string;

  constructor(message: string, status?: number, providerMessage?: string) {
    super(message);
    this.name = "ChatApiError";
    this.status = status;
    this.providerMessage = providerMessage;
  }
}

export function isAbortError(error: unknown): boolean {
  return (
    error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")
  );
}

export function isTimeoutError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "TimeoutError";
}

export function extractErrorMessage(payload: unknown): string {
  if (typeof payload === "string" && payload.trim()) return payload.trim();
  if (payload && typeof payload === "object") {
    const object = payload as Record<string, unknown>;
    const error = object.error;
    if (typeof error === "string" && error.trim()) return error.trim();
    if (error && typeof error === "object") {
      const message = (error as Record<string, unknown>).message;
      if (typeof message === "string" && message.trim()) return message.trim();
    }
    if (typeof object.message === "string" && object.message.trim()) {
      return object.message.trim();
    }
  }
  return "";
}

export function createApiError(
  status: number,
  payload: unknown,
  fallback = "The model provider returned an error",
): ChatApiError {
  const providerMessage = extractErrorMessage(payload);
  return new ChatApiError(providerMessage || fallback, status, providerMessage || undefined);
}

