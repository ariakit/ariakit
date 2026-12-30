import { afterEach, expect, test, vi } from "vitest";
import { getOrigin } from "./api.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

test.each([
  ["https://192.168.0.2:4321/path", "https://192.168.0.2:4321"],
  ["http://localhost:4321", "http://localhost:4321"],
  ["http://127.0.0.1:4321", "http://127.0.0.1:4321"],
  ["http://[::1]:4321", "http://[::1]:4321"],
])("accepts the address %s", (url, origin) => {
  vi.stubEnv("ARIAKIT_URL", url);
  expect(getOrigin()).toBe(origin);
});

// A login for them would go through the network as plain text.
test.each([
  "http://ariakit.com",
  "http://192.168.0.2:4321",
  "http://localhost.example.com",
  "http://localhost@example.com",
])("refuses the address %s", (url) => {
  vi.stubEnv("ARIAKIT_URL", url);
  expect(getOrigin).toThrow("ARIAKIT_URL must start with https://.");
});
