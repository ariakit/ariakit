/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { expect, test } from "vitest";
import { getEnvironment } from "../src/environments.ts";
import { handleRequest } from "../src/middleware.ts";

test("a request that Access did not sign gets no page", async () => {
  let rendered = false;
  const next = async () => {
    rendered = true;
    return new Response("page");
  };
  const context = {
    request: new Request("https://admin.ariakit.com/"),
    url: new URL("https://admin.ariakit.com/"),
    params: {},
    locals: {},
  };
  // The tests have no DEV_STAFF_EMAIL, so only a signed header would pass.
  const response = await handleRequest(context, next);
  expect(response.status).toBe(403);
  expect(rendered).toBe(false);
});

test("only no prefix and preview are environments", () => {
  expect(getEnvironment(undefined)?.id).toBe("production");
  expect(getEnvironment("preview")?.id).toBe("preview");
  expect(getEnvironment("other")).toBeUndefined();
  expect(getEnvironment("preview/other")).toBeUndefined();
});
