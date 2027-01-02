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
import {
  disclosure,
  disclosureButton,
  disclosureButtonLabel,
  disclosureChevron,
  disclosureContent,
  disclosureContentBody,
} from "@ariakit/ui/styles/disclosure";
import { IconChevronDown } from "@tabler/icons-react";
import type { AnatomyPart } from "../anatomy.react.tsx";
import { Anatomy } from "../anatomy.react.tsx";

const parts: AnatomyPart<typeof ak>[] = [
  {
    name: "DisclosureProvider",
    side: "end",
    at: 0.12,
    provider: true,
    text: "Holds the state, and connects the button to the content.",
    props: [
      { name: "defaultOpen", text: "Whether the content shows at first." },
      { name: "open", text: "The state, when your code keeps it." },
      { name: "setOpen", text: "Runs when the state changes." },
    ],
  },
  {
    name: "Disclosure",
    side: "start",
    text: "The button that shows and hides the content. Screen readers say whether it’s open.",
    props: [
      {
        name: "toggleOnClick",
        text: "Whether a click changes the state.",
      },
    ],
  },
  {
    name: "DisclosureContent",
    side: "end",
    at: 0.6,
    text: "What the button shows. It stays in the page while it’s closed, but nobody can see or reach it.",
    props: [
      {
        name: "unmountOnHide",
        text: "Takes it out of the page while it’s closed.",
      },
      {
        name: "alwaysVisible",
        text: "Leaves it to your styles to hide it.",
      },
    ],
  },
];

export default function DisclosureAnatomyFigure() {
  return (
    <Anatomy
      label="The parts of a disclosure"
      parts={parts}
      defaultPart="Disclosure"
      width={276}
    >
      <ak.DisclosureProvider defaultOpen>
        <div {...disclosure.jsx({ className: "w-full shadow" })}>
          <ak.Disclosure data-part="Disclosure" {...disclosureButton.jsx()}>
            <span {...disclosureButtonLabel.jsx()}>What are vegetables?</span>
            <span
              {...disclosureChevron.jsx({
                $direction: "down",
                $position: "end",
              })}
            >
              <IconChevronDown aria-hidden />
            </span>
          </ak.Disclosure>
          <ak.DisclosureContent
            data-part="DisclosureContent"
            {...disclosureContent.jsx()}
          >
            <div {...disclosureContentBody.jsx()}>
              Vegetables are parts of plants that people or animals eat, such as
              leaves, roots, and seeds.
            </div>
          </ak.DisclosureContent>
        </div>
      </ak.DisclosureProvider>
    </Anatomy>
  );
}
