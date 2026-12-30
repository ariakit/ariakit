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
