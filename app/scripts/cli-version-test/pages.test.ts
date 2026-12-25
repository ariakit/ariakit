/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { randomInt } from "node:crypto";
import { once } from "node:events";
import { createServer } from "node:net";
import { expect, test, vi } from "vitest";
import { getFreePort } from "./pages.ts";

vi.mock("node:crypto", { spy: true });

test("a free port is not one that the system gives to others", async () => {
  const port = await getFreePort();
  expect(port).toBeLessThan(32_768);
  const server = createServer().listen(port, "localhost");
  await once(server, "listening");
  server.close();
});

test.each(["127.0.0.1", "0.0.0.0"])(
  "a port that is in use on %s is not free",
  async (address) => {
    const usedPort = await getFreePort();
    const server = createServer().listen(usedPort, address);
    await once(server, "listening");
    vi.mocked(randomInt).mockImplementationOnce(() => usedPort);
    expect(await getFreePort()).not.toBe(usedPort);
    server.close();
  },
);
