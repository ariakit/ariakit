/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { hash } from "node:crypto";
import { afterEach, expect, test, vi } from "vitest";
import { createBucket } from "./bucket.ts";

const options = {
  endpoint: "https://account.example.com",
  name: "files",
  accessKeyId: "key",
  secretAccessKey: "secret",
};

const bucket = createBucket(options);

function stubFetch(createResponse: () => Response) {
  const requests: { request: Request; text: string }[] = [];
  vi.stubGlobal("fetch", async (request: Request) => {
    requests.push({ request, text: await request.clone().text() });
    return createResponse();
  });
  return requests;
}

function createError(status: number, code: string) {
  const xml = `<?xml version="1.0"?><Error><Code>${code}</Code></Error>`;
  return new Response(xml, { status });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

test("reads a file with a signed request", async () => {
  const requests = stubFetch(() => new Response("text"));
  expect(await bucket.read("versions/2027-01-14/docs.json")).toBe("text");
  const [{ request } = {}] = requests;
  expect(request?.url).toBe(
    "https://account.example.com/files/versions/2027-01-14/docs.json",
  );
  expect(request?.headers.get("Authorization")).toMatch(
    /^AWS4-HMAC-SHA256 Credential=key\/\d{8}\/auto\/s3\/aws4_request, /,
  );
});

test("refuses an address with the name of the bucket", async () => {
  const requests = stubFetch(() => new Response("text"));
  const { endpoint } = options;
  expect(() =>
    createBucket({ ...options, endpoint: `${endpoint}/files` }),
  ).toThrow("The S3 address must end before the name of the bucket");
  await createBucket({ ...options, endpoint: `${endpoint}/` }).read("a.json");
  expect(requests[0]?.request.url).toBe(`${endpoint}/files/a.json`);
});

test("refuses an address without HTTPS, except on this computer", async () => {
  const requests = stubFetch(() => new Response("{}"));
  const { host } = new URL(options.endpoint);
  expect(() =>
    createBucket({ ...options, endpoint: `http://${host}` }),
  ).toThrow("The S3 address must start with https:");
  const endpoint = "http://localhost:9000";
  await createBucket({ ...options, endpoint }).read("a.json");
  expect(requests[0]?.request.url).toBe(`${endpoint}/files/a.json`);
});

test("returns null only for a file that is not there", async () => {
  stubFetch(() => createError(404, "NoSuchKey"));
  expect(await bucket.read("versions.json")).toBeNull();
  stubFetch(() => createError(404, "NoSuchBucket"));
  await expect(bucket.read("versions.json")).rejects.toThrow(
    "The bucket files answered 404 (NoSuchBucket) for versions.json",
  );
  stubFetch(() => createError(403, "AccessDenied"));
  await expect(bucket.read("versions.json")).rejects.toThrow("AccessDenied");
});

test("writes a file with the hash of its text", async () => {
  const requests = stubFetch(() => new Response());
  const text = '{ "name": "é" }';
  await bucket.write("versions.json", text);
  expect(requests).toMatchObject([{ request: { method: "PUT" }, text }]);
  expect(requests[0]?.request.headers.get("X-Amz-Content-Sha256")).toBe(
    hash("sha256", text),
  );
  stubFetch(() => createError(403, "AccessDenied"));
  await expect(bucket.write("versions.json", text)).rejects.toThrow(
    "The bucket files answered 403 (AccessDenied) for versions.json",
  );
});
