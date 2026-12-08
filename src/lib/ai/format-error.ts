import type { TFunction } from "i18next";

export function formatChatError(
  message: string | undefined,
  status: number | undefined,
  t: TFunction,
): string {
  if (message?.startsWith("errors.")) return t(message);
  if (status === 401) return t("errors.unauthorized");
  if (status === 403) return t("errors.forbidden");
  if (status === 404) return t("errors.notFound");
  if (status === 429) return t("errors.rateLimited");
  if (status && status >= 500) return t("errors.serverError");

  const lower = message?.toLowerCase() ?? "";
  if (lower.includes("timeout") || lower.includes("timed out")) return t("errors.timeout");
  if (
    lower.includes("fetch") ||
    lower.includes("network") ||
    lower.includes("failed to connect") ||
    lower.includes("load failed")
  ) {
    return t("errors.network");
  }
  if (lower.includes("no content")) return t("errors.noContent");
  return message || t("errors.requestFailed");
}

