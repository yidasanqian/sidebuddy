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
    (error instanceof DOMException && (error.name === "AbortError" || error.name === "TimeoutError")) ||
    (error instanceof Error && (error.name === "AbortError" || error.name === "TimeoutError"))
  );
}

export function isTimeoutError(error: unknown): boolean {
  return (
    (error instanceof DOMException || error instanceof Error) && error.name === "TimeoutError"
  );
}

type ProviderErrorLike = {
  message?: unknown;
  status?: unknown;
  statusCode?: unknown;
  responseBody?: unknown;
  cause?: unknown;
};

export function providerErrorStatus(error: unknown): number | undefined {
  const candidate = error as ProviderErrorLike | null;
  if (!candidate || typeof candidate !== "object") return undefined;
  if (typeof candidate.statusCode === "number") return candidate.statusCode;
  if (typeof candidate.status === "number") return candidate.status;
  return providerErrorStatus(candidate.cause);
}

export function providerErrorMessage(error: unknown): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === "string" && error.trim()) return error.trim();
  return "The model provider returned an error";
}

export function toChatApiError(error: unknown): ChatApiError {
  if (error instanceof ChatApiError) return error;
  return new ChatApiError(
    providerErrorMessage(error),
    providerErrorStatus(error),
    providerErrorMessage(error),
  );
}

