/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { Server } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";
import createCloudflarePreviewServer from "@astrojs/cloudflare/entrypoints/preview";
import type { PreviewServer, PreviewServerParams } from "astro";
import { getNextjsPreviewId, getNextjsUrlFromRequest } from "./nextjs.ts";

function getHttpServer(preview: PreviewServer) {
  if (!("server" in preview)) return;
  if (!(preview.server instanceof Server)) return;
  return preview.server;
}

function getNextjsRedirectLocation(
  request: IncomingMessage,
  nextjsPort: string,
) {
  const rawUrl = request.url;
  if (!rawUrl?.startsWith("/")) return;
  if (rawUrl.startsWith("//")) return;
  const host = request.headers.host ?? "localhost";
  const requestUrl = URL.parse(rawUrl, `http://${host}`);
  if (!requestUrl) return;
  const nextjsExampleId = getNextjsPreviewId(requestUrl.pathname);
  if (!nextjsExampleId) return;
  return getNextjsUrlFromRequest({
    requestUrl: requestUrl.href,
    path: `/${nextjsExampleId}`,
    env: { NEXTJS_PORT: nextjsPort },
  });
}

/**
 * Runs `handler` before the request listeners of the server. They get only the
 * requests that it forwards.
 */
function interceptRequests(
  server: Server,
  handler: (
    request: IncomingMessage,
    response: ServerResponse,
    forward: () => void,
  ) => void,
) {
  const listeners = server.listeners("request");
  server.removeAllListeners("request");
  server.on("request", (request: IncomingMessage, response: ServerResponse) => {
    handler(request, response, () => {
      for (const listener of listeners) {
        listener.call(server, request, response);
      }
    });
  });
}

const assetTypes = new Map([
  [".css", "text/css; charset=utf-8"],
  [".jpg", "image/jpeg"],
  [".js", "text/javascript; charset=utf-8"],
  [".woff2", "font/woff2"],
]);

// Browsers also send an Origin header when a page loads its own module scripts.
function isSameOriginGet({ method, headers }: IncomingMessage) {
  if (method !== "GET") return false;
  if (!headers.origin) return true;
  return headers.origin === `http://${headers.host}`;
}

/**
 * Serves the built files of `/_astro/` from the disk instead of through the
 * local Worker, which uses several times the CPU for each file. A page can load
 * hundreds of them, so this takes a large part of a browser test run. Returns
 * the number of files. The Worker still answers every other request, such as a
 * request from another origin, which needs CORS headers.
 */
export function attachPreviewAssets(server: Server, assetsDir: string) {
  // A request only selects one of these paths, so it can't read another file.
  const files = new Map<string, { path: string; type: string }>();
  for (const file of globSync("_astro/**/*", { cwd: assetsDir })) {
    const type = assetTypes.get(extname(file));
    if (!type) continue;
    const url = `/${file.replaceAll("\\", "/")}`;
    files.set(url, { path: join(assetsDir, file), type });
  }
  interceptRequests(server, async (request, response, forward) => {
    const file = files.get(request.url ?? "");
    if (!file || !isSameOriginGet(request)) {
      forward();
      return;
    }
    let body: Buffer;
    try {
      body = await readFile(file.path);
    } catch {
      // A new build can remove the file while the server runs.
      forward();
      return;
    }
    response.writeHead(200, {
      "content-type": file.type,
      "content-length": body.byteLength,
      // The same value as in public/_headers.
      "cache-control": "public, max-age=31536000, immutable",
      // The same value as in the Worker answers. Without it, browsers can reuse
      // the cached file, which has no CORS headers, for another origin.
      vary: "Origin",
    });
    response.end(body);
  });
  return files.size;
}

/**
 * Intercepts Next.js preview requests on the local preview server so a runtime
 * `NEXTJS_PORT` override still applies after `@cloudflare/vite-plugin` v2
 * removed `CLOUDFLARE_INCLUDE_PROCESS_ENV`.
 */
export function attachPreviewNextjsRedirect(
  server: Server,
  nextjsPort: string,
) {
  interceptRequests(server, (request, response, forward) => {
    const location = getNextjsRedirectLocation(request, nextjsPort);
    if (location) {
      response.writeHead(307, { location });
      response.end();
      return;
    }
    forward();
  });
}

export default async function createPreviewServer(
  params: PreviewServerParams,
): Promise<PreviewServer> {
  const preview = await createCloudflarePreviewServer(params);
  const server = getHttpServer(preview);
  if (server) {
    // The client folder in the params is not where Cloudflare builds to.
    const assetsDir = fileURLToPath(
      new URL(".cloudflare/output/v1/workers/default/assets/", params.root),
    );
    const count = attachPreviewAssets(server, assetsDir);
    if (!count) {
      params.logger.warn(
        `Found no files to serve from the disk in ${assetsDir}, so the local Worker serves all built files, which is slower.`,
      );
    }
  }
  const nextjsPort = process.env.NEXTJS_PORT;
  if (!nextjsPort) return preview;
  if (!server) {
    // Without the redirect, Next.js previews fall back to the Worker's default
    // port, which can be another checkout's Next.js server.
    params.logger.warn(
      `Cannot redirect Next.js previews to NEXTJS_PORT=${nextjsPort}, because the preview server is not a Node HTTP server.`,
    );
    return preview;
  }
  attachPreviewNextjsRedirect(server, nextjsPort);
  return preview;
}
