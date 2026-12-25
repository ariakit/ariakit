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
import { AwsClient } from "aws4fetch";

/** The private store with the saved versions of our files. */
export interface Bucket {
  /** Returns the text of a file, or null when there is no such file. */
  read: (path: string) => Promise<string | null>;
  write: (path: string, text: string) => Promise<void>;
}

export interface BucketOptions {
  /** The S3 address of the account, without the name of the bucket. */
  endpoint: string;
  name: string;
  accessKeyId: string;
  secretAccessKey: string;
}

/**
 * The errors of S3 are XML, such as `<Error><Code>NoSuchKey</Code></Error>`.
 */
async function getErrorCode(response: Response) {
  const text = await response.text();
  return text.match(/<Code>(\w+)<\/Code>/)?.[1];
}

/**
 * Reads and writes a bucket through its S3 address. The REST API of Cloudflare
 * refuses a key that is only for the files of one bucket.
 * https://developers.cloudflare.com/r2/platform/troubleshooting/#object-level-api-tokens-fail-against-the-rest-api
 */
export function createBucket({
  endpoint,
  name,
  ...credentials
}: BucketOptions): Bucket {
  const { protocol, hostname, pathname } = new URL(endpoint);
  // Only a test on this computer has no HTTPS.
  if (protocol !== "https:" && hostname !== "localhost") {
    throw new Error("The S3 address must start with https:");
  }
  // The page of a bucket shows its address with the name at the end. With that
  // one, each file would get a wrong path in the bucket, without an error.
  if (pathname !== "/") {
    throw new Error("The S3 address must end before the name of the bucket");
  }
  // It tries again when the server is busy or has an error.
  const client = new AwsClient({
    ...credentials,
    service: "s3",
    region: "auto",
  });
  const getUrl = (path: string) => new URL(`/${name}/${path}`, endpoint).href;
  const getError = (path: string, { status }: Response, code = "no code") =>
    new Error(`The bucket ${name} answered ${status} (${code}) for ${path}`);
  return {
    async read(path) {
      const response = await client.fetch(getUrl(path));
      if (response.ok) return response.text();
      const code = await getErrorCode(response);
      // A bucket that does not exist has the status 404 too.
      if (code === "NoSuchKey") return null;
      throw getError(path, response, code);
    },
    async write(path, text) {
      const response = await client.fetch(getUrl(path), {
        method: "PUT",
        body: text,
        headers: {
          "Content-Type": "application/json",
          // The store refuses a text that changed on its way.
          "X-Amz-Content-Sha256": hash("sha256", text),
        },
      });
      if (response.ok) return;
      throw getError(path, response, await getErrorCode(response));
    },
  };
}
