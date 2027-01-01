/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { cx } from "clava";
import { contentClass } from "#app/components/plus-landing/layout.react.tsx";
import { useFlow } from "./flow.react.tsx";
import { Box, padClass, Title } from "./parts.react.tsx";
import { SignInStep } from "./sign-in.react.tsx";
import { Stage, useStepFocus } from "./stage.react.tsx";

export interface DoorProps {
  title: string;
  lead: string;
}

/** The sign-in as a page of its own, with what it is for beside it. */
export function Door({ title, lead }: DoorProps) {
  const { signInStep } = useFlow();
  const stepRef = useStepFocus(signInStep);
  return (
    <div
      className={cx(
        "grid grid-cols-1 gap-px lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]",
        contentClass,
      )}
    >
      <Box className={cx("justify-center-safe", padClass)}>
        <Title lead={lead}>{title}</Title>
      </Box>
      <Box
        ref={stepRef}
        active
        data-part="step"
        role="region"
        aria-label="Account"
        className="scroll-mt-20 lg:min-h-144"
      >
        <Stage id={signInStep}>
          <SignInStep step={signInStep} />
        </Stage>
      </Box>
    </div>
  );
}
