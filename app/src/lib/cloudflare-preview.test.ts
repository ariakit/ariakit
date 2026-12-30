/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { createServer } from "node:http";
import { expect, test, vi } from "vitest";
import { attachPreviewNextjsRedirect } from "./cloudflare-preview.ts";

async function startServer(
  nextjsPort: string,
  fallback: (url: string | undefined) => void,
) {
  const server = createServer((request, response) => {
    fallback(request.url);
    response.writeHead(200, { "content-type": "text/plain" });
    response.end("fallback");
  });
  await new Promise<void>((resolve) => {
    server.listen(0, "127.0.0.1", resolve);
  });
  const address = server.address();
  if (!address || typeof address === "string") {
    throw new Error("The test server has no port");
  }
  attachPreviewNextjsRedirect(server, nextjsPort);
  return {
    origin: `http://127.0.0.1:${address.port}`,
    async [Symbol.asyncDispose]() {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    },
  };
}

test("redirects Next.js preview requests to the configured NEXTJS_PORT", async () => {
  const fallback = vi.fn();
  await using fixture = await startServer("3456", fallback);

  const response = await fetch(
    `${fixture.origin}/react/previews/tabs/nextjs/?tab=sent&tab=drafts`,
    { redirect: "manual" },
  );

  expect(response.status).toBe(307);
  expect(response.headers.get("location")).toBe(
    "http://localhost:3456/tabs/nextjs?tab=sent&tab=drafts",
  );
  expect(fallback).not.toHaveBeenCalled();
});

test("forwards non-Next.js preview requests to the underlying server", async () => {
  const fallback = vi.fn();
  await using fixture = await startServer("3456", fallback);

  const response = await fetch(`${fixture.origin}/react/previews/dialog/`, {
    redirect: "manual",
  });

  expect(response.status).toBe(200);
  expect(await response.text()).toBe("fallback");
  expect(fallback).toHaveBeenCalledWith("/react/previews/dialog/");
});
