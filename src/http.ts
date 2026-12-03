import { request } from "https";

import type { HttpGet } from "./shared/client";

/**
 * Node's https module instead of fetch: the plugin runs in a browser-like window, and the
 * API sends no CORS headers, so a cross-origin fetch could be blocked. Desktop only.
 */
export const nodeHttp: HttpGet = (url, headers) =>
  new Promise((resolve, reject) => {
    const req = request(url, { method: "GET", headers, timeout: 60_000 }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("end", () => resolve({ status: res.statusCode ?? 0, body: Buffer.concat(chunks).toString("utf8") }));
      res.on("error", reject);
    });
    req.on("timeout", () => req.destroy(new Error("Request timed out")));
    req.on("error", reject);
    req.end();
  });
