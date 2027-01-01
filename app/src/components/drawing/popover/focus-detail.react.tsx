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
  popoverDescription,
  popoverDisclosure,
  popoverDismiss,
  popoverHeading,
} from "@ariakit/ui/styles/popover";
import { useRef, useState } from "react";
import { Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { HeardBar } from "../heard.react.tsx";
import type { Heard } from "../heard.ts";
import { getBox, getRem, useMeasure } from "../measure.ts";
import type { FocusWay } from "../popup-focus.react.tsx";
import {
  FocusMarks,
  getFocusedBox,
  getPopupProps,
  getRoundBox,
  getWayAround,
  getWayDown,
  HeardLines,
  inlinePopoverProps,
  PopupPlace,
  readHeardIn,
  readPopup,
  shouldHide,
} from "../popup-focus.react.tsx";
import { Stage } from "../stage.react.tsx";

const ID = "popover-drawing";

const longest: Heard[][] = [
  [
    {
      name: "View invite",
      role: "button",
      states: ["opens a dialog", "collapsed"],
    },
  ],
  [
    { name: "Team meeting", role: "dialog", states: ["Friday at 10:00"] },
    { name: "Accept", role: "button", states: [] },
  ],
];

const longestResult = getResult({
  open: true,
  inside: true,
  onPopup: false,
  hasHeading: false,
});

export default function PopoverFocusDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const switchesRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<Element>(null);
  const [hasHeading, setHasHeading] = useState(true);
  const [hasDescription, setHasDescription] = useState(true);
  const store = ak.usePopoverStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const parts = readPopup(stage, ID, lastRef);
    const next = stage.querySelector(`#${ID}-next`);
    if (!parts || !next) return null;
    const { popup, control, initial, focused, open, inside, onPopup } = parts;
    const from = getBox(focused, stage);
    const getWay = (name: string, to: Element) =>
      getWayAround({
        name,
        from,
        to: getBox(to, stage),
        popup: getBox(popup, stage),
        side: "right",
        rem: getRem(stage),
      });
    const ways: FocusWay[] = [];
    if (!open) {
      ways.push(getWay("Enter", initial));
    } else if (inside) {
      ways.push(getWay("Escape", control));
      // From the popover itself, the Tab key goes to the control in it.
      if (!onPopup) {
        ways.push(getWayDown("Tab", from, getBox(next, stage)));
      }
    }
    return {
      open,
      inside,
      onPopup,
      heard: readHeardIn(popup, focused),
      marks: {
        focused: getFocusedBox(focused, stage),
        target: open ? null : getRoundBox(initial, stage),
        ways,
      },
    };
  });

  return (
    <Drawing label="Where the focus goes when a popover opens and closes, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <FocusMarks {...drawing.marks} />}
        >
          <div className="grid justify-items-center px-9 py-8">
            <ak.PopoverDisclosure
              store={store}
              id={`${ID}-control`}
              {...popoverDisclosure.jsx({ $lightnessPush: true })}
            >
              View invite
            </ak.PopoverDisclosure>
            <div className="mt-8 mb-12 w-full">
              <PopupPlace open={open}>
                <ak.Popover
                  store={store}
                  id={ID}
                  hideOnInteractOutside={(event) =>
                    shouldHide(event, switchesRef)
                  }
                  {...inlinePopoverProps}
                  {...getPopupProps(open)}
                >
                  <div className="grid gap-1">
                    {/* The outline of the page has no place for a heading of a
                      drawing. */}
                    {hasHeading ? (
                      <ak.PopoverHeading
                        id={`${ID}-heading`}
                        render={<div role="none" />}
                        {...popoverHeading.jsx()}
                      >
                        Team meeting
                      </ak.PopoverHeading>
                    ) : (
                      <div {...popoverHeading.jsx()}>Team meeting</div>
                    )}
                    {hasDescription ? (
                      <ak.PopoverDescription
                        id={`${ID}-description`}
                        {...popoverDescription.jsx()}
                      >
                        Friday at 10:00
                      </ak.PopoverDescription>
                    ) : (
                      <p {...popoverDescription.jsx()}>Friday at 10:00</p>
                    )}
                  </div>
                  <ak.PopoverDismiss
                    {...popoverDismiss.jsx({
                      $layer: "brand",
                      className: "justify-self-end",
                    })}
                  >
                    Accept
                  </ak.PopoverDismiss>
                </ak.Popover>
              </PopupPlace>
            </div>
            {/* The next control of the page, under the one in the popover. */}
            <div className="flex w-full max-w-80 justify-end px-4">
              <ak.Button
                id={`${ID}-next`}
                {...button.jsx({ $lightnessPush: true })}
              >
                Reply
              </ak.Button>
            </div>
          </div>
        </Stage>
        <HeardBar>
          <HeardLines heard={drawing?.heard} longest={longest} />
        </HeardBar>
      </DrawingBox>
      <div ref={switchesRef}>
        <DrawingControls>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Switch
              label="PopoverHeading"
              checked={hasHeading}
              onChange={setHasHeading}
            />
            <Switch
              label="PopoverDescription"
              checked={hasDescription}
              onChange={setHasDescription}
            />
          </div>
          <DrawingStatus texts={[longestResult]}>
            {drawing && getResult({ ...drawing, hasHeading })}
          </DrawingStatus>
        </DrawingControls>
      </div>
    </Drawing>
  );
}

interface ResultParams {
  open: boolean;
  inside: boolean;
  onPopup: boolean;
  hasHeading: boolean;
}

function getResult({ open, inside, onPopup, hasHeading }: ResultParams) {
  if (!open) {
    return "Enter or Space opens the popover, and the focus goes to the first control in it.";
  }
  const way = inside ? "goes back to" : "stays on";
  const results = [
    `Escape closes the popover, and the focus ${way} the button.`,
  ];
  if (inside && !onPopup) {
    results.push(
      "The Tab key goes on to the page, which closes the popover too.",
    );
  }
  if (!hasHeading) {
    results.push("Without PopoverHeading, the title doesn’t name the popover.");
  }
  return results.join(" ");
}
