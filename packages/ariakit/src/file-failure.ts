import type { Failure } from "./api.ts";

/**
 * The result for an error of the file system, or undefined for another error.
 * The functions of this program throw such an error as it is, because only a
 * command knows what it changed before.
 */
export function getFileFailure(error: unknown): Failure | undefined {
  if (!(error instanceof Error)) return;
  if (!("code" in error)) return;
  if (!("syscall" in error)) return;
  // Such as for a user without a home folder. Its message says more.
  if (error.code === "ERR_SYSTEM_ERROR") return;
  // A full disk is an error of an open file, and Node.js does not name it.
  const path = "path" in error ? String(error.path) : "a file";
  const message = `Cannot read or write ${path} (${String(error.code)}).`;
  return { ok: false, code: "WRITE", message };
}
