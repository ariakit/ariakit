/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Server } from "node:http";
import type { IncomingMessage, ServerResponse } from "node:http";
import createCloudflarePreviewServer from "@astrojs/cloudflare/entrypoints/preview";
import type { CreatePreviewServer, PreviewServer } from "astro";
import { getNextjsPreviewId, getNextjsUrlFromRequest } from "./nextjs.ts";

function getHttpServer(preview: PreviewServer) {
  if (!("server" in preview)) return;
  if (!(preview.server instanceof Server)) return;
  return preview.server;
}

function parsePreviewRequestUrl(request: IncomingMessage, port: number) {
  const rawUrl = request.url;
  if (!rawUrl?.startsWith("/")) return;
  if (rawUrl.startsWith("//")) return;
  const host = request.headers.host ?? `localhost:${port}`;
  try {
    return new URL(rawUrl, `http://${host}`);
  } catch {
    return;
  }
}

/**
 * Intercepts Next.js preview requests on the local preview server so a runtime
 * `NEXTJS_PORT` override still applies after `@cloudflare/vite-plugin` v2
 * removed `CLOUDFLARE_INCLUDE_PROCESS_ENV`.
 */
export function attachPreviewNextjsRedirect(
  server: Server,
  port: number,
  nextjsPort: string,
) {
  const listeners = server.listeners("request");
  server.removeAllListeners("request");
  server.on("request", (request: IncomingMessage, response: ServerResponse) => {
    const requestUrl = parsePreviewRequestUrl(request, port);
    const nextjsExampleId = requestUrl
      ? getNextjsPreviewId(requestUrl.pathname)
      : null;
    if (requestUrl && nextjsExampleId) {
      const location = getNextjsUrlFromRequest({
        requestUrl: requestUrl.href,
        path: `/${nextjsExampleId}`,
        env: { NEXTJS_PORT: nextjsPort },
      });
      response.writeHead(307, { location });
      response.end();
      return;
    }
    for (const listener of listeners) {
      listener.call(server, request, response);
    }
  });
}

const createPreviewServer: CreatePreviewServer = async (params) => {
  const preview = await createCloudflarePreviewServer(params);
  const nextjsPort = process.env.NEXTJS_PORT;
  if (!nextjsPort) return preview;
  const server = getHttpServer(preview);
  if (!server) return preview;
  attachPreviewNextjsRedirect(server, preview.port, nextjsPort);
  return preview;
};

export default createPreviewServer;
