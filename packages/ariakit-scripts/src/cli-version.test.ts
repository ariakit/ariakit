import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, expect, onTestFinished, test, vi } from "vitest";
import { runCLIVersion } from "./cli-version.ts";

afterEach(() => {
  vi.unstubAllEnvs();
});

test("a release does not miss the Plus examples", async () => {
  const source = mkdtempSync(join(tmpdir(), "ariakit-version-"));
  onTestFinished(() => rmSync(source, { recursive: true, force: true }));
  vi.stubEnv("ARIAKIT_PLUS", "required");
  const version = runCLIVersion({
    version: "2027-01-14",
    out: join(source, "version"),
    source,
  });
  await expect(version).rejects.toThrow("is empty");
});
