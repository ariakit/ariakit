import { expect, onTestFinished, test, vi } from "vitest";
import { supportsInert } from "./dom.ts";

test("supportsInert returns false without a DOM", () => {
  expect(supportsInert()).toBe(false);
});

// A server can define a partial document for another library. It has no `Node`
// and `Document` globals, and an error at import would stop the server.
test("loads on a server with a partial document", async () => {
  onTestFinished(() => {
    vi.unstubAllGlobals();
    vi.resetModules();
  });
  const document = { createElement: () => ({}) };
  vi.stubGlobal("window", globalThis);
  vi.stubGlobal("document", document);
  vi.resetModules();
  const { canUseDOM, getDocument } = await import("./dom.ts");
  expect(typeof Node).toBe("undefined");
  expect(typeof Document).toBe("undefined");
  expect(canUseDOM).toBe(true);
  expect(getDocument()).toBe(document);
});
