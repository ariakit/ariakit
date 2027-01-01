/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Checkout } from "./checkout.react.tsx";
import { Device, Message } from "./device.react.tsx";
import { Door } from "./door.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { Home } from "./home.react.tsx";

function Failed() {
  const { refresh } = useFlow();
  return (
    <div role="alert">
      <Message
        title="Something went wrong here"
        detail="Try again in a minute."
      >
        <div className="flex justify-center">
          <Button $lightnessPush onClick={refresh}>
            Try again
          </Button>
        </div>
      </Message>
    </div>
  );
}

function Content() {
  const { page, user, mode, deleted } = useFlow();
  if (page.failed) return <Failed />;
  if (deleted) return <Message title="Your account is deleted" takesFocus />;
  if (mode === "path") return <Checkout />;
  if (mode === "device") return <Device />;
  // A dialog or an error of one person must not stay for the next one.
  if (mode === "home") return <Home key={user?.id} />;
  return (
    <Door
      title="Welcome back"
      lead="Your licenses, your team, and your agents."
    />
  );
}

/** The page of each address. See style.css for its place in the window. */
export function Page() {
  const { page, mode } = useFlow();
  return (
    <div
      data-plus-page={page.failed ? "failed" : mode}
      className="min-w-0 px-(--app-gutter)"
    >
      <Content />
    </div>
  );
}
