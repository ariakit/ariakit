/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { CopyButton } from "@ariakit/ui/components/copy-button.ariakit.react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

// More time to look at the result than a page needs.
const DURATION = 5000;

export default function CopyButtonHeardDetail() {
  return (
    <HeardRows label="What a screen reader reads for three copy buttons">
      <HeardRow
        selector="button"
        longest={{ name: "Copy link", role: "button", states: [] }}
        element={
          <CopyButton
            $border
            value="https://ariakit.com/invite/7f3k2"
            feedbackDuration={DURATION}
          >
            Copy<span className="sr-only"> link</span>
          </CopyButton>
        }
      >
        The label is short, and the rest of the name is in visually hidden text.
        After a copy, the result is the name.
      </HeardRow>
      <HeardRow
        selector="button"
        longest={{ name: "Copy API key", role: "button", states: [] }}
        element={
          <CopyButton
            $border
            value="ak_test_7f3k2plq"
            label="Copy API key"
            feedbackDuration={DURATION}
          />
        }
      >
        <Code>label</Code> names a button without a visible label. It’s the text
        of the tooltip too, and the result takes its place.
      </HeardRow>
      <HeardRow
        selector="button"
        longest={{ name: "Copy invite code", role: "button", states: [] }}
        element={
          <CopyButton
            $border
            value="7F3K-2PLQ"
            aria-label="Copy invite code"
            feedbackDuration={DURATION}
          />
        }
      >
        <Code>aria-label</Code> stays the same after a copy, so the name doesn’t
        say the result. Don’t use it here.
      </HeardRow>
    </HeardRows>
  );
}
