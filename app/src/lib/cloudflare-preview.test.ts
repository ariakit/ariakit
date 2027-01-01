/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { mkdtempDisposable, mkdir, rm, writeFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { Server } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, test, vi } from "vitest";
import {
  attachPreviewAssets,
  attachPreviewNextjsRedirect,
} from "./cloudflare-preview.ts";

async function startServer(
  attach: (server: Server) => void,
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
  attach(server);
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
  await using fixture = await startServer(
    (server) => attachPreviewNextjsRedirect(server, "3456"),
    fallback,
  );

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
  await using fixture = await startServer(
    (server) => attachPreviewNextjsRedirect(server, "3456"),
    fallback,
  );

  const response = await fetch(`${fixture.origin}/react/previews/dialog/`, {
    redirect: "manual",
  });

  expect(response.status).toBe(200);
  expect(await response.text()).toBe("fallback");
  expect(fallback).toHaveBeenCalledWith("/react/previews/dialog/");
});

async function createAssets() {
  const dir = await mkdtempDisposable(join(tmpdir(), "preview-assets-"));
  await mkdir(join(dir.path, "_astro"));
  await writeFile(join(dir.path, "_astro/page.a1b2.js"), "export {};");
  await writeFile(join(dir.path, "index.html"), "<p>Home</p>");
  return dir;
}

test("serves built files from the disk", async () => {
  await using assets = await createAssets();
  const fallback = vi.fn();
  await using fixture = await startServer((server) => {
    expect(attachPreviewAssets(server, assets.path)).toBe(1);
  }, fallback);

  const url = `${fixture.origin}/_astro/page.a1b2.js`;
  // Browsers send the origin of the page with its module scripts.
  const requestHeaders: HeadersInit[] = [{}, { origin: fixture.origin }];
  for (const headers of requestHeaders) {
    const response = await fetch(url, { headers });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("export {};");
    expect(response.headers.get("content-type")).toBe(
      "text/javascript; charset=utf-8",
    );
    expect(response.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(response.headers.get("vary")).toBe("Origin");
  }
  expect(fallback).not.toHaveBeenCalled();
});

test("forwards the requests that need the Worker", async () => {
  await using assets = await createAssets();
  const fallback = vi.fn();
  await using fixture = await startServer((server) => {
    attachPreviewAssets(server, assets.path);
  }, fallback);

  const asset = "/_astro/page.a1b2.js";
  const requests: Array<[path: string, init?: RequestInit]> = [
    ["/"],
    ["/index.html"],
    ["/_astro/missing.js"],
    [asset, { method: "POST" }],
    [asset, { headers: { origin: "http://localhost:3000" } }],
  ];
  for (const [path, init] of requests) {
    const response = await fetch(`${fixture.origin}${path}`, init);
    expect(await response.text()).toBe("fallback");
    expect(fallback).toHaveBeenLastCalledWith(path);
  }
  expect(fallback).toHaveBeenCalledTimes(requests.length);

  // A new build can remove a file while the server runs.
  await rm(join(assets.path, asset));
  const response = await fetch(`${fixture.origin}${asset}`);
  expect(await response.text()).toBe("fallback");
});
