/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import {
  Callout,
  CalloutTitle,
} from "@ariakit/ui/components/callout.ariakit.react";
import { Code } from "@ariakit/ui/components/code.ariakit.react";
import { HeardRow, HeardRows } from "../heard-rows.react.tsx";

export default function CalloutHeardDetail() {
  return (
    <HeardRows
      label="What a screen reader reads for the titles of a callout"
      width="15rem"
    >
      <HeardRow
        selector="[role=note]"
        longest={{ role: "note", states: ["Warning This key expires today."] }}
        element={
          <Callout type="warning" className="flex-1">
            <p>This key expires today.</p>
          </Callout>
        }
      >
        The default title is the word of the type.
      </HeardRow>
      <HeardRow
        selector={["[role=note]", "h3"]}
        longest={[
          { role: "note", states: ["Caution: Delete the key This is final."] },
          { name: "Delete the key", role: "heading", states: ["level 3"] },
        ]}
        element={
          <Callout type="caution" className="flex-1">
            <CalloutTitle render={<h3 />}>Delete the key</CalloutTitle>
            <p>This is final.</p>
          </Callout>
        }
      >
        Your own title doesn’t show the word, so the callout adds it in a
        visually hidden text. This title starts a section, so it’s a heading,
        with <Code>{"render={<h3 />}"}</Code>.
      </HeardRow>
      <HeardRow
        selector="[role=note]"
        longest={{ role: "note", states: ["Tip Press F to search."] }}
        element={
          <Callout type="tip" className="flex-1">
            <CalloutTitle $show={false} />
            <p>Press F to search.</p>
          </Callout>
        }
      >
        <Code>{"$show={false}"}</Code> hides the title only on the screen.
      </HeardRow>
    </HeardRows>
  );
}
