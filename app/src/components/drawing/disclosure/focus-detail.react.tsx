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
import {
  disclosure,
  disclosureButton,
  disclosureButtonLabel,
  disclosureChevron,
  disclosureContent,
  disclosureContentBody,
} from "@ariakit/ui/styles/disclosure";
import { link } from "@ariakit/ui/styles/link";
import { IconChevronDown } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar, HeardLines } from "../heard.react.tsx";
import type { Heard } from "../heard.ts";
import { readHeard } from "../heard.ts";
import { getBox, getRem, useMeasure } from "../measure.ts";
import type { FocusWay } from "../popup-focus.react.tsx";
import {
  FocusMarks,
  getFocusedBox,
  getWayAround,
  getWayBack,
} from "../popup-focus.react.tsx";
import { Stage } from "../stage.react.tsx";

const ID = "disclosure-drawing";

const longest: Heard[][] = [
  [
    {
      name: "What are vegetables?",
      role: "button",
      states: ["collapsed", "heading level 3"],
    },
  ],
];

const results = {
  closed:
    "Enter or Space opens the content, and the focus stays on the button. The Tab key skips the closed content.",
  open: "Enter or Space closes the content, and the focus stays on the button. The Tab key goes on to the content.",
  link: "From the content, the Tab key goes on to the page, and the content stays open.",
  next: "The focus is after the content.",
};

/** The element with the focus, and whether the content is open. */
type Place = keyof typeof results;

/**
 * Reads a control, and the heading around it, which comes as one more state.
 */
function readInHeading(control: Element): Heard {
  const heard = readHeard(control);
  const heading = control.closest("h3");
  if (!heading) return heard;
  const { role, states } = readHeard(heading);
  return {
    ...heard,
    states: [...heard.states, [role, ...states].join(" ")],
  };
}

export default function DisclosureFocusDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<Element>(null);
  const [hasHeading, setHasHeading] = useState(true);
  const store = ak.useDisclosureStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const box = stage.querySelector(`#${ID}`);
    const control = stage.querySelector(`#${ID}-control`);
    const more = stage.querySelector(`#${ID}-more`);
    const next = stage.querySelector(`#${ID}-next`);
    if (!box || !control || !more || !next) return null;
    const { activeElement } = stage.ownerDocument;
    if (stage.contains(activeElement)) {
      lastRef.current = activeElement;
    }
    const getPlace = (): Place => {
      if (lastRef.current === next) return "next";
      if (open && lastRef.current === more) return "link";
      return open ? "open" : "closed";
    };
    const place = getPlace();
    const elements = { closed: control, open: control, link: more, next };
    const focused = elements[place];
    const from = getBox(focused, stage);
    const ways: FocusWay[] = [];
    if (focused === control) {
      ways.push(getWayBack("Enter", from, "top"));
    }
    if (focused !== next) {
      const way = getWayAround({
        name: "Tab",
        from,
        to: getBox(place === "open" ? more : next, stage),
        popup: getBox(box, stage),
        side: "right",
        rem: getRem(stage),
      });
      const [start, corner, lastCorner] = way.points;
      if (start && corner && lastCorner) {
        // The button is as wide as its box, so the label is on the way down.
        way.label = { x: corner.x, y: (start.y + lastCorner.y) / 2 };
      }
      ways.push(way);
    }
    return {
      place,
      heard: [readInHeading(focused)],
      marks: { focused: getFocusedBox(focused, stage), ways },
    };
  });

  const control = (
    <ak.Disclosure
      store={store}
      id={`${ID}-control`}
      {...disclosureButton.jsx()}
    >
      <span {...disclosureButtonLabel.jsx()}>What are vegetables?</span>
      <span
        {...disclosureChevron.jsx({ $direction: "down", $position: "end" })}
      >
        <IconChevronDown aria-hidden />
      </span>
    </ak.Disclosure>
  );

  return (
    <Drawing label="Where the focus goes with a disclosure, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <FocusMarks {...drawing.marks} />}
        >
          {/* Room for the open content, which then moves nothing below it. Some
              parts of the disclosure have a z-index, and the arrows go over
              them. */}
          <div className="isolate flex min-h-64 max-sm:min-h-76 flex-col items-center gap-4 px-9 pt-14 pb-8">
            <div
              id={ID}
              {...disclosure.jsx({
                $rounded: "xl",
                $p: 3,
                $lighten: true,
                // The chevron and the hover style read the open state from this
                // box.
                className:
                  "w-full max-w-80 shadow has-[>[data-open]]:[--disclosure-open:1]",
              })}
            >
              {hasHeading ? <h3>{control}</h3> : control}
              <ak.DisclosureContent store={store} {...disclosureContent.jsx()}>
                <div {...disclosureContentBody.jsx({ className: "grid" })}>
                  Parts of plants that people eat.
                  <a
                    id={`${ID}-more`}
                    href="https://en.wikipedia.org/wiki/Vegetable"
                    {...link.jsx({ className: "justify-self-start" })}
                  >
                    Read more
                  </a>
                </div>
              </ak.DisclosureContent>
            </div>
            <div className="flex w-full max-w-80 justify-end">
              <ak.Button
                id={`${ID}-next`}
                {...button.jsx({ $lightnessPush: true })}
              >
                Ask a question
              </ak.Button>
            </div>
          </div>
        </Stage>
        <HeardBar>
          <HeardLines heard={drawing?.heard} longest={longest} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch label="h3" checked={hasHeading} onChange={setHasHeading} />
        <DrawingStatus texts={Object.values(results)}>
          {drawing && results[drawing.place]}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}
