export function deriveOriginPattern(baseUrl: string): string {
  let url: URL;
  try {
    url = new URL(baseUrl.trim());
  } catch {
    throw new Error("Invalid API base URL");
  }

  const isLocal =
    url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1");
  if (url.protocol !== "https:" && !isLocal) {
    throw new Error("API base URL must use HTTPS, or HTTP on localhost/127.0.0.1");
  }
  if (url.username || url.password) {
    throw new Error("API base URL must not contain credentials");
  }

  return `${url.origin}/*`;
}

export async function requestHostPermission(baseUrl: string): Promise<boolean> {
  const origin = deriveOriginPattern(baseUrl);
  return chrome.permissions.request({ origins: [origin] });
}

export async function hasHostPermission(baseUrl: string): Promise<boolean> {
  const origin = deriveOriginPattern(baseUrl);
  return chrome.permissions.contains({ origins: [origin] });
}

