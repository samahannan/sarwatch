import { createServer, type Server } from "node:http";

export const DEFAULT_PORT = 4000;

export function resolvePort(raw: string | undefined): number {
  const port = Number.parseInt(raw ?? "", 10);
  return Number.isInteger(port) && port > 0 ? port : DEFAULT_PORT;
}

export function createFeedServer(): Server {
  return createServer((req, res) => {
    if (req.method === "GET" && req.url === "/health") {
      res.writeHead(200, { "content-type": "application/json" });
      res.end(JSON.stringify({ ok: true }));
      return;
    }
    res.writeHead(404, { "content-type": "application/json" });
    res.end(JSON.stringify({ error: "not found" }));
  });
}
