/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Callout } from "@ariakit/ui/components/callout.ariakit.react";
import { Prose } from "@ariakit/ui/components/prose.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

interface MovePhoneProps {
  /** Whether each note is a callout, and not only the one about the risk. */
  boxed?: boolean;
}

function MovePhone({ boxed }: MovePhoneProps) {
  const time = <p>The copy takes about ten minutes.</p>;
  const distance = <p>The copy is faster when the phones are side by side.</p>;
  return (
    <Prose className="w-full max-w-80 text-sm">
      {/* The outline of the page has no place for a heading of a drawing. */}
      <p className="text-base font-medium">Move to a new phone</p>
      {boxed ? <Callout type="note">{time}</Callout> : time}
      {boxed ? <Callout type="tip">{distance}</Callout> : distance}
      <Callout type="caution">
        <p>The copy deletes everything on the new phone.</p>
      </Callout>
    </Prose>
  );
}

export default function CalloutEmphasisDetail() {
  return (
    <DoDontDrawing
      label="A page with one callout, and one with a callout for each note"
      do={{
        text: "Keep the callout for the real risk. People see it even when they only skim the page.",
        children: <MovePhone />,
      }}
      dont={{
        text: "Put every note in a callout. The risk is then only one box of many.",
        children: <MovePhone boxed />,
      }}
    />
  );
}
