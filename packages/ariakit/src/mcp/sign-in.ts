import { randomUUID } from "node:crypto";
import type {
  InputRequiredResult,
  ServerContext,
} from "@modelcontextprotocol/server";
import { inputRequired } from "@modelcontextprotocol/server";
import type { Result } from "../protocol.ts";

const REQUEST_KEY = "signIn";

interface RunParams<T> {
  context: ServerContext;
  /** Closes the window. The answer then has only the text. */
  signal: AbortSignal;
  getResult: () => Promise<Result<T>>;
}

export interface SignInWindow {
  /**
   * Runs a function of the CLI. When it needs a sign-in, and the editor can
   * open a link, it shows the link in a window first. The text of the answer
   * has the link too, because many editors have no window, or close it.
   */
  run: <T>(params: RunParams<T>) => Promise<Result<T> | InputRequiredResult>;
}

export interface CreateSignInWindowParams {
  /** The standard from 2026-07-28 on, in which a server sends no request. */
  isModern: boolean;
  /** In milliseconds. How long a call waits for a click in the window. */
  timeout: number;
  /** Whether the editor can open a link. */
  hasWindow: (context: ServerContext) => boolean;
}

export function createSignInWindow({
  isModern,
  timeout,
  hasWindow,
}: CreateSignInWindowParams): SignInWindow {
  // Two calls at the same time get the same code, and one window is enough.
  const shownCodes = new Set<string>();
  return {
    async run({ context, signal, getResult }) {
      const result = await getResult();
      if (result.ok) return result;
      if (result.code !== "SIGN_IN") return result;
      if (!hasWindow(context)) return result;
      // The person closed the window, or did not allow the code yet.
      if (context.mcpReq.inputResponses?.[REQUEST_KEY]) return result;
      // The time is over. The next call can still show the window.
      if (signal.aborted) return result;
      const { userCode, url } = result.data;
      if (shownCodes.has(userCode)) return result;
      shownCodes.add(userCode);
      const message = `Sign in with an account that has Ariakit Plus. The page must show the code ${userCode}.`;
      if (isModern) {
        const request = inputRequired.elicitUrl({ message, url });
        return inputRequired({ inputRequests: { [REQUEST_KEY]: request } });
      }
      // The library can do this step too, but after a timeout, its answer has
      // no link.
      try {
        const { action } = await context.mcpReq.elicitInput(
          { mode: "url", message, url, elicitationId: randomUUID() },
          { timeout, signal },
        );
        if (action !== "accept") return result;
      } catch {
        // Nobody clicked in time, or the editor has no window after all.
        return result;
      }
      return getResult();
    },
  };
}
