export type ApiEndpoints = {
  baseUrl: string;
  chatUrl: string;
  modelsUrl: string;
  originPattern: string;
};

function isLocalHttp(url: URL): boolean {
  return (
    url.protocol === "http:" && (url.hostname === "localhost" || url.hostname === "127.0.0.1")
  );
}

function normalizePath(path: string): string {
  const normalized = path.replace(/\/+/g, "/").replace(/\/+$/, "");
  return normalized || "";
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

export function normalizeBaseUrl(input: string): ApiEndpoints {
  const url = validateApiUrl(input);
  const path = normalizePath(url.pathname);
  const isChatEndpoint = path.endsWith("/chat/completions");
  const rootPath = isChatEndpoint ? path.slice(0, -"/chat/completions".length) : path;

  const chatUrl = new URL(url.toString());
  if (!isChatEndpoint) {
    chatUrl.pathname = normalizePath(`${path}/chat/completions`);
  }

  const modelsUrl = new URL(url.toString());
  modelsUrl.pathname = normalizePath(`${rootPath}/models`);

  const baseUrl = new URL(url.toString());
  baseUrl.pathname = rootPath || "/";

  return {
    baseUrl: baseUrl.toString().replace(/\/$/, ""),
    chatUrl: chatUrl.toString(),
    modelsUrl: modelsUrl.toString(),
    originPattern: `${url.origin}/*`,
  };
}

