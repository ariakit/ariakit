/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "CompositeProvider",
    side: "end",
    at: 0.15,
    provider: true,
    text: "Holds the items and the active one.",
    props: [
      {
        name: "focusLoop",
        text: "Whether the arrow keys go from the last item to the first one.",
      },
      {
        name: "focusWrap",
        text: "Whether they go from the end of a row to the start of the next one.",
      },
      {
        name: "virtualFocus",
        text: "Keeps the focus on the Composite, and only marks the active item.",
      },
      { name: "activeId", text: "The active item, when your code keeps it." },
    ],
  },
  {
    name: "Composite",
    side: "end",
    at: 0.8,
    text: "The element around the items. The Tab key goes to it once. Give it a role and a name.",
  },
  {
    name: "CompositeRow",
    side: "start",
    text: "A row of items. With rows, the up and down arrow keys keep the column.",
  },
  {
    name: "CompositeItem",
    side: "top",
    text: "One item, which the arrow keys reach. It’s a button by default, so give it the role that fits the one of the Composite.",
    props: [{ name: "disabled", text: "The arrow keys go past it." }],
  },
];

const rows = [
  { Euro: "€", Pound: "£", Yen: "¥", Cent: "¢" },
  { Copyright: "©", Registered: "®", Trademark: "™", Degree: "°" },
];

export default function CompositeAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a composite"
      parts={parts}
      defaultPart="CompositeItem"
      width={240}
    >
      <ak.CompositeProvider>
        <ak.Composite
          data-part="Composite"
          role="grid"
          aria-label="Symbols"
          className="grid gap-1"
        >
          {rows.map((row, index) => (
            <ak.CompositeRow
              key={index}
              role="row"
              data-part={index === 0 ? "CompositeRow" : undefined}
              className="grid grid-cols-4 gap-1"
            >
              {Object.entries(row).map(([name, symbol]) => (
                <ak.CompositeItem
                  key={name}
                  role="gridcell"
                  aria-label={name}
                  data-part={name === "Pound" ? "CompositeItem" : undefined}
                  {...button.jsx({ $lightnessPush: true, $px: "sm" })}
                >
                  {symbol}
                </ak.CompositeItem>
              ))}
            </ak.CompositeRow>
          ))}
        </ak.Composite>
      </ak.CompositeProvider>
    </Anatomy>
  );
}
