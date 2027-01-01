/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { useEffect, useRef, useState } from "react";

// The part of Cloudflare Turnstile that this file uses.
// https://developers.cloudflare.com/turnstile/get-started/client-side-rendering/
interface Turnstile {
  render: (
    container: HTMLElement,
    options: {
      sitekey: string;
      appearance: "interaction-only";
      size: "flexible";
      theme: string;
      retry: "never";
      callback: (token: string) => void;
      "error-callback": (code: string) => boolean;
      "unsupported-callback": () => void;
      "before-interactive-callback": () => void;
      "after-interactive-callback": () => void;
    },
  ) => string;
  remove: (widgetId: string) => void;
}

declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}

const SCRIPT_URL =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

// A firewall can hold the request without an answer. The form must not wait
// until the browser gives up.
const SCRIPT_TIMEOUT = 10 * 1000;

// Cloudflare refuses a token after 5 minutes.
const TOKEN_LIFETIME = 4 * 60 * 1000;

/**
 * Returns the public key of the check. Its secret key is `TURNSTILE_SECRET_KEY`
 * on the server.
 */
function getSiteKey() {
  const { hostname } = window.location;
  if (/(^|\.)preview\.ariakit\.com$/.test(hostname)) {
    return "0x4AAAAAAG4pMiskgxUQ5MI5";
  }
  if (/(^|\.)ariakit\.com$/.test(hostname)) {
    return "0x4AAAAAAG4pM6dv5o3TbV6y";
  }
  // Cloudflare's key for tests, which always passes.
  return "1x00000000000000000000AA";
}

let script: Promise<Turnstile> | null = null;

function loadTurnstile() {
  script ??= new Promise((resolve, reject) => {
    const element = document.createElement("script");
    const fail = () => {
      // Only once, or a late event would discard the next try.
      clearTimeout(timeout);
      element.onload = null;
      element.onerror = null;
      script = null;
      element.remove();
      reject(new Error("The bot check did not load"));
    };
    const timeout = setTimeout(fail, SCRIPT_TIMEOUT);
    element.src = SCRIPT_URL;
    element.onerror = fail;
    element.onload = () => {
      clearTimeout(timeout);
      if (!window.turnstile) return fail();
      resolve(window.turnstile);
    };
    // Use appendChild here and below. Astro checks this file with Cloudflare's
    // HTMLRewriter types, where Element.append rejects DOM nodes.
    document.head.appendChild(element);
  });
  return script;
}

interface RunCheckParams {
  container: HTMLElement;
  signal: AbortSignal;
  onVisibleChange: (visible: boolean) => void;
}

async function runCheck({
  container,
  signal,
  onVisibleChange,
}: RunCheckParams) {
  signal.throwIfAborted();
  const turnstile = await loadTurnstile();
  signal.throwIfAborted();
  const element = document.createElement("div");
  container.appendChild(element);
  let widgetId = "";
  try {
    return await new Promise<string>((resolve, reject) => {
      const fail = () => reject(new Error("The bot check failed"));
      signal.onabort = fail;
      widgetId = turnstile.render(element, {
        sitekey: getSiteKey(),
        appearance: "interaction-only",
        size: "flexible",
        theme: document.documentElement.dataset.theme ?? "auto",
        retry: "never",
        callback: resolve,
        "error-callback": () => {
          fail();
          return true;
        },
        "unsupported-callback": fail,
        "before-interactive-callback": () => onVisibleChange(true),
        "after-interactive-callback": () => onVisibleChange(false),
      });
    });
  } finally {
    signal.onabort = null;
    onVisibleChange(false);
    turnstile.remove(widgetId);
    element.remove();
  }
}

let takeToken: (() => Promise<string>) | null = null;

/**
 * Returns a token for one request, which tells the server that the visitor is
 * not a bot. The page must show a `BotCheck`.
 */
export async function getBotCheckToken() {
  if (!takeToken) throw new Error("The page has no bot check");
  return takeToken();
}

/**
 * The place of the bot check in a form, after its button. Most visitors never
 * see it. Cloudflare asks the others to select a checkbox.
 */
export function BotCheck() {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const [waitingRequests, setWaitingRequests] = useState(0);

  useEffect(() => {
    const container = ref.current;
    if (!container) return;
    const controller = new AbortController();
    const { signal } = controller;
    let nextToken: Promise<string>;
    let expiresAt = 0;

    // A check takes a second or two, so it runs before a request needs the
    // token. The next check waits for the previous one, since the visitor must
    // not see two of them.
    const prepare = (previousToken?: Promise<string>) => {
      const token = Promise.resolve(previousToken)
        .catch(() => {})
        .then(() =>
          runCheck({ container, signal, onVisibleChange: setVisible }),
        );
      nextToken = token;
      expiresAt = Infinity;
      const setExpiration = (time: number) => {
        if (nextToken !== token) return;
        expiresAt = time;
      };
      token.then(
        () => setExpiration(Date.now() + TOKEN_LIFETIME),
        () => setExpiration(0),
      );
    };

    prepare();
    const takeNextToken = async () => {
      if (Date.now() >= expiresAt) {
        prepare();
      }
      const token = nextToken;
      prepare(token);
      setWaitingRequests((count) => count + 1);
      try {
        return await token;
      } finally {
        setWaitingRequests((count) => count - 1);
      }
    };
    takeToken = takeNextToken;
    return () => {
      // The next step of a form can have its own check already, while this one
      // still fades out.
      if (takeToken === takeNextToken) {
        takeToken = null;
      }
      controller.abort();
    };
  }, []);

  // The next check can ask for a click while no request needs its token yet.
  const needed = visible && waitingRequests > 0;

  useEffect(() => {
    if (!needed) return;
    ref.current?.scrollIntoView({ block: "nearest" });
  }, [needed]);

  return (
    // Without a place in the layout, the form adds no gap for it.
    <div className={needed ? "grid gap-3" : "absolute"}>
      {/* Always there, or a screen reader may not read the text. */}
      <p role="status">
        {needed && "Confirm that you are not a bot to continue."}
      </p>
      <div ref={ref} hidden={visible && !needed} />
    </div>
  );
}
