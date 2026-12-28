/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ButtonProps } from "@ariakit/ui/components/button.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import type { ReactNode } from "react";
import { useState } from "react";

/** Returns the text of an error, or nothing when the action worked. */
export type Action = () => Promise<string | null | undefined>;

/** The state of a button that sends one request. */
export function useAction(action: Action) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const run = async () => {
    setPending(true);
    setError("");
    const text = await action();
    // Also after a success, because Back can show this page again.
    setPending(false);
    setError(text ?? "");
  };
  return { pending, error, run };
}

export interface ActionButtonProps {
  $layer?: ButtonProps["$layer"];
  className?: string;
  children: ReactNode;
  action: Action;
}

/** A button that sends one request, and shows its error. */
export function ActionButton({ action, ...props }: ActionButtonProps) {
  const { pending, error, run } = useAction(action);
  return (
    <div className="grid justify-items-start gap-2">
      <Button
        // Without a color, the fill shows the box of the button.
        $lightnessPush={!props.$layer}
        disabled={pending}
        accessibleWhenDisabled
        onClick={run}
        {...props}
      />
      <p role="alert" className="text-sm empty:hidden">
        {error}
      </p>
    </div>
  );
}
