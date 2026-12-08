function isLocalHttp(url: URL): boolean {
  return (
    url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  );
}

export function validateApiUrl(input: string): URL {
  let url: URL;
  try {
    url = new URL(input.trim());
  } catch {
    throw new Error("Invalid API base URL");
  }

  if (url.protocol !== "https:" && !isLocalHttp(url)) {
    throw new Error("API base URL must use HTTPS, or HTTP on localhost/127.0.0.1");
  }
  if (url.username || url.password) {
    throw new Error("API base URL must not contain credentials");
  }
  if (url.hash) {
    url.hash = "";
  }
  return url;
}

export function normalizeProviderBaseUrl(input: string): string {
  const url = validateApiUrl(input);
  return url.toString().replace(/\/+$/, "");
}

