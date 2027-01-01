/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { appendFileSync, globSync } from "node:fs";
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

const diagUrls: string[] = [];
if (process.env.DIAG_LOG) {
  const log = process.env.DIAG_LOG;
  setInterval(() => {
    const urls = diagUrls.splice(0);
    if (urls.length) appendFileSync(log, `${urls.join("\n")}\n`);
  }, 500).unref();
}

const ASTRO_ASSET_TYPES = new Map([
  [".css", "text/css; charset=utf-8"],
  [".js", "text/javascript; charset=utf-8"],
  [".svg", "image/svg+xml"],
  [".woff2", "font/woff2"],
]);

/**
 * Answers the requests for built files with a hash in their name from the disk.
 * Through the local Worker, each file costs about ten times the CPU, and a page
 * can load hundreds of them.
 */
export function attachPreviewAssets(server: Server, assetsDir: string) {
  const files = new Set(
    globSync("_astro/**/*", { cwd: assetsDir }).map(
      (file) => `/${file.replaceAll("\\", "/")}`,
    ),
  );
  const listeners = server.listeners("request");
  server.removeAllListeners("request");
  server.on("request", (request: IncomingMessage, response: ServerResponse) => {
    const forward = () => {
      for (const listener of listeners) {
        listener.call(server, request, response);
      }
    };
    const url = request.url ?? "";
    diagUrls.push(url);
    const type = ASTRO_ASSET_TYPES.get(extname(url));
    // Browsers also send the origin of the page itself with module scripts. The
    // server adds CORS headers to the requests of other origins.
    const { origin, host } = request.headers;
    const isSameOrigin = !origin || origin === `http://${host}`;
    const isGet = request.method === "GET";
    if (!type || !isGet || !isSameOrigin || !files.has(url)) {
      forward();
      return;
    }
    readFile(join(assetsDir, url)).then((body) => {
      response.writeHead(200, {
        "content-type": type,
        "content-length": body.byteLength,
        "cache-control": "public, max-age=31536000, immutable",
      });
      response.end(body);
    }, forward);
  });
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
  const listeners = server.listeners("request");
  server.removeAllListeners("request");
  server.on("request", (request: IncomingMessage, response: ServerResponse) => {
    const location = getNextjsRedirectLocation(request, nextjsPort);
    if (location) {
      response.writeHead(307, { location });
      response.end();
      return;
    }
    for (const listener of listeners) {
      listener.call(server, request, response);
    }
  });
}

export default async function createPreviewServer(
  params: PreviewServerParams,
): Promise<PreviewServer> {
  const preview = await createCloudflarePreviewServer(params);
  const assetServer = getHttpServer(preview);
  if (assetServer && process.env.DIAG_STATIC === "1") {
    const assetsUrl = new URL(
      "./.cloudflare/output/v1/workers/default/assets/",
      params.root,
    );
    attachPreviewAssets(assetServer, fileURLToPath(assetsUrl));
  }
  const nextjsPort = process.env.NEXTJS_PORT;
  if (!nextjsPort) return preview;
  const server = getHttpServer(preview);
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
