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
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import { DoDontDrawing } from "../do-dont.react.tsx";

interface TipProps {
  /** Whether the name is in the quote, and not in a caption after it. */
  nameInside?: boolean;
}

function Tip({ nameInside }: TipProps) {
  const name = "Joana Pires";
  return (
    <BlockquoteFigure className="w-full max-w-64">
      <Blockquote $marks>
        <p>Let the dough rest. It does half of the work for you.</p>
        {nameInside && <p>{name}</p>}
      </Blockquote>
      {!nameInside && <BlockquoteCaption>{name}</BlockquoteCaption>}
    </BlockquoteFigure>
  );
}

export default function BlockquoteNameDetail() {
  return (
    <DoDontDrawing
      label="A quote with the name below it, and one with the name in it"
      do={{
        text: "Put the name after the quote. People see who said it, and where the words end.",
        children: <Tip />,
      }}
      dont={{
        text: "Put the name in the quote. It reads as the last words that the person said.",
        children: <Tip nameInside />,
      }}
    />
  );
}
