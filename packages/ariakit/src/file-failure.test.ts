import { existsSync, readdirSync, writeFileSync } from "node:fs";
import { expect, test } from "vitest";
import { getFileFailure } from "./file-failure.ts";

function getError(run: () => void) {
  try {
    run();
  } catch (error) {
    return error;
  }
  return;
}

test("names the path and the reason", () => {
  const error = getError(() => readdirSync(import.meta.filename));
  expect(getFileFailure(error)).toEqual({
    ok: false,
    code: "WRITE",
    message: `Cannot read or write ${import.meta.filename} (ENOTDIR).`,
  });
});

// Each write to this file says that the disk is full.
test.runIf(existsSync("/dev/full"))("knows the error of a full disk", () => {
  const error = getError(() => writeFileSync("/dev/full", "text"));
  expect(getFileFailure(error)).toEqual({
    ok: false,
    code: "WRITE",
    message: "Cannot read or write a file (ENOSPC).",
  });
});

test("leaves other errors alone", () => {
  expect(getFileFailure(new Error("No"))).toBeUndefined();
  const error = getError(() => new URL("nowhere"));
  expect(getFileFailure(error)).toBeUndefined();
  // What `os.homedir` throws for a user that the system does not know.
  const code = "ERR_SYSTEM_ERROR";
  const systemError = Object.assign(new Error("No"), { code, syscall: "uv" });
  expect(getFileFailure(systemError)).toBeUndefined();
});
