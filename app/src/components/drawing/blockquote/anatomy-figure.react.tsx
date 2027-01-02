/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type * as ui from "@ariakit/ui/components/blockquote.ariakit.react";
import {
  Blockquote,
  BlockquoteCaption,
  BlockquoteFigure,
} from "@ariakit/ui/components/blockquote.ariakit.react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy, getSpaceBelow } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ui>[] = [
  {
    name: "BlockquoteFigure",
    side: "end",
    at: 0.15,
    text: "Keeps the quote and the name together. Without a name, leave it out.",
    props: [
      {
        name: "$gap",
        text: "The space between the quote and the name.",
        mark: (boxes) => {
          return getSpaceBelow(boxes.Blockquote, boxes.BlockquoteCaption);
        },
      },
      { name: "$border", text: "With $p, makes it a card for both." },
    ],
  },
  {
    name: "Blockquote",
    side: "start",
    text: "The words of the other person, and nothing else.",
    props: [
      { name: "$bar", text: "The line at the start. False takes it away." },
      { name: "$marks", text: "Adds quotation marks." },
      { name: "lang", text: "The language, which also picks the marks." },
      { name: "$edge", text: "The color of the line." },
    ],
  },
  {
    name: "BlockquoteCaption",
    side: "end",
    text: "The name of the person or the source. It starts at the edge of the quoted text.",
  },
];

export default function BlockquoteAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a quote"
      parts={parts}
      defaultPart="Blockquote"
      width={280}
    >
      <BlockquoteFigure data-part="BlockquoteFigure">
        <Blockquote data-part="Blockquote">
          <p>Make the accessible choice the easy one.</p>
        </Blockquote>
        <BlockquoteCaption data-part="BlockquoteCaption">
          Mira Okafor
        </BlockquoteCaption>
      </BlockquoteFigure>
    </Anatomy>
  );
}
