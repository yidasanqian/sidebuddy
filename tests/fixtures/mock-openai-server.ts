import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import type { AddressInfo } from "node:net";

type MockServerOptions = {
  delayMs?: number;
};

function readBody(request: IncomingMessage): Promise<string> {
  return new Promise((resolve, reject) => {
    let body = "";
    request.setEncoding("utf8");
    request.on("data", (chunk: string) => {
      body += chunk;
    });
    request.on("end", () => resolve(body));
    request.on("error", reject);
  });
}

function json(response: ServerResponse, status: number, payload: unknown): void {
  response.writeHead(status, { "Content-Type": "application/json" });
  response.end(JSON.stringify(payload));
}

function streamChunk(response: ServerResponse, payload: unknown): void {
  response.write(`data: ${JSON.stringify(payload)}\n\n`);
}

export async function startMockOpenAIServer(options: MockServerOptions = {}) {
  const delayMs = options.delayMs ?? 5;
  const server = createServer(async (request, response) => {
    if (request.url === "/v1/models" && request.method === "GET") {
      json(response, 200, { data: [{ id: "mock-model" }] });
      return;
    }

    if (request.url !== "/v1/chat/completions" || request.method !== "POST") {
      json(response, 404, { error: { message: "not found" } });
      return;
    }

    const raw = await readBody(request);
    let body: { model?: string } = {};
    try {
      body = JSON.parse(raw) as { model?: string };
    } catch {
      json(response, 400, { error: { message: "invalid json" } });
      return;
    }

    if (body.model === "mock-401") {
      json(response, 401, { error: { message: "invalid api key" } });
      return;
    }
    if (body.model === "mock-500") {
      json(response, 500, { error: { message: "upstream failed" } });
      return;
    }
    if (body.model === "mock-json") {
      json(response, 200, {
        choices: [{ message: { content: "json answer" }, finish_reason: "stop" }],
        usage: { prompt_tokens: 4, completion_tokens: 2 },
      });
      return;
    }

    response.writeHead(200, {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    });
    streamChunk(response, { choices: [{ delta: { reasoning_content: "think " } }] });
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    streamChunk(response, { choices: [{ delta: { content: "Hello" } }] });
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    streamChunk(response, { choices: [{ delta: { content: " world" } }] });
    await new Promise((resolve) => setTimeout(resolve, delayMs));
    streamChunk(response, {
      choices: [{ delta: {}, finish_reason: "stop" }],
      usage: { prompt_tokens: 8, completion_tokens: 3 },
    });
    response.write("data: [DONE]\n\n");
    response.end();
  });

  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address() as AddressInfo;
  return {
    baseUrl: `http://127.0.0.1:${address.port}/v1`,
    close: () =>
      new Promise<void>((resolve, reject) =>
        server.close((error) => (error ? reject(error) : resolve())),
      ),
  };
}

