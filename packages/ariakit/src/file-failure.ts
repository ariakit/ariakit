import type { Failure } from "./api.ts";
import type { Result } from "./protocol.ts";

/** Whether something is an error with one of these codes, such as `ENOENT`. */
export function hasErrorCode(error: unknown, codes: string[]) {
  if (!(error instanceof Error)) return false;
  if (!("code" in error)) return false;
  return codes.includes(String(error.code));
}

/** The result for an error of the file system, or undefined for another one. */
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

/** Runs something, and returns an error of the file system as a result. */
export async function catchFileFailure<T>(
  run: () => Promise<Result<T>>,
): Promise<Result<T>> {
  try {
    return await run();
  } catch (error) {
    const failure = getFileFailure(error);
    if (!failure) throw error;
    return failure;
  }
}
