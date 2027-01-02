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
import { ButtonSlot } from "@ariakit/ui/components/button.ariakit.react";
import {
  hovercardDescription,
  hovercardDisclosure,
  hovercardHeading,
} from "@ariakit/ui/styles/hovercard";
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
import { getBox, getRem, useMeasure } from "../measure.ts";
import type { FocusWay } from "../popup-focus.react.tsx";
import {
  FocusMarks,
  getFocusedBox,
  getPopupProps,
  getRoundBox,
  getWayAround,
  getWayOver,
  inlinePopoverProps,
  PopupPlace,
  readHeardIn,
  readPopup,
} from "../popup-focus.react.tsx";
import { Stage } from "../stage.react.tsx";

const ID = "hovercard-drawing";

const longest: Heard[][] = [
  [
    {
      name: "More details about Ariakit",
      role: "button",
      states: ["opens a dialog", "collapsed"],
    },
  ],
  [
    { name: "Ariakit", role: "dialog", states: ["Accessible components"] },
    { name: "View on GitHub", role: "link", states: [] },
  ],
];

const results = {
  link: "The Tab key goes from the link to a button, which shows while the link has the focus.",
  mouse:
    "When the mouse opens the hovercard, the focus stays where it is. Escape closes it.",
  button:
    "Enter or Space opens the hovercard, and the focus goes to the first control in it.",
  buttonOpen: "Escape closes the hovercard, and the focus stays on the button.",
  noName:
    "Without aria-label, the button has no name, because it only has an icon.",
  card: "Escape closes the hovercard, and the focus goes back to the link.",
};

/** The element with the focus. */
type Place = "link" | "button" | "card";

export default function HovercardFocusDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<Element>(null);
  // The button is out of sight without the focus, but the drawing is still
  // about it while a person uses the switch of its label.
  const onButtonRef = useRef(false);
  const [hasLabel, setHasLabel] = useState(true);
  const store = ak.useHovercardStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const parts = readPopup(stage, ID, lastRef);
    const button = stage.querySelector(`#${ID}-button`);
    const room = stage.querySelector("[data-part=button]");
    if (!parts || !button || !room) return null;
    const { popup, control, initial, open } = parts;
    const { activeElement } = stage.ownerDocument;
    // When the mouse opens the hovercard, the drawing is about the link again.
    if (open || stage.contains(activeElement)) {
      onButtonRef.current = activeElement === button;
    }
    const focused = onButtonRef.current ? button : parts.focused;
    // The button has no size of its own while it's out of sight.
    const roomBox = getRoundBox(room, stage);
    const from = focused === button ? roomBox : getBox(focused, stage);
    const popupBox = getBox(popup, stage);
    const ways: FocusWay[] = [];
    let place: Place = "link";
    if (popup.contains(focused)) {
      place = "card";
      ways.push(
        getWayAround({
          name: "Escape",
          from,
          to: getBox(control, stage),
          popup: popupBox,
          side: "left",
          rem: getRem(stage),
        }),
      );
    } else if (focused === button) {
      place = "button";
      if (!open) {
        ways.push(
          getWayAround({
            name: "Enter",
            from,
            to: getBox(initial, stage),
            popup: popupBox,
            side: "right",
            rem: getRem(stage),
          }),
        );
      }
    } else {
      ways.push(getWayOver("Tab", from, roomBox));
    }
    const isHidden = button.getBoundingClientRect().width < 2;
    const getTarget = () => {
      if (place === "link") return isHidden ? roomBox : null;
      if (open) return null;
      return getRoundBox(initial, stage);
    };
    return {
      open,
      place,
      heard: readHeardIn(popup, focused),
      marks: {
        focused:
          isHidden && focused === button
            ? roomBox
            : getFocusedBox(focused, stage),
        target: getTarget(),
        ways,
      },
    };
  });

  return (
    <Drawing label="Where the focus goes when a hovercard opens and closes, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <FocusMarks {...drawing.marks} />}
        >
          <div className="grid justify-items-center gap-8 px-9 pt-12 pb-10">
            <div className="flex items-center gap-3">
              <ak.HovercardAnchor
                store={store}
                id={`${ID}-control`}
                href="https://bsky.app/profile/ariakit.com"
                {...link.jsx()}
              >
                @ariakit.com
              </ak.HovercardAnchor>
              {/* Keeps the place of the button, so it moves nothing when it
                  shows. */}
              <div
                data-part="button"
                className="relative grid size-6 place-items-center rounded-full"
              >
                <ak.HovercardDisclosure
                  store={store}
                  id={`${ID}-button`}
                  aria-label={
                    hasLabel ? "More details about Ariakit" : undefined
                  }
                  {...hovercardDisclosure.jsx()}
                >
                  <ButtonSlot>
                    <IconChevronDown aria-hidden />
                  </ButtonSlot>
                </ak.HovercardDisclosure>
              </div>
            </div>
            <PopupPlace open={open}>
              <ak.Hovercard
                store={store}
                id={ID}
                {...inlinePopoverProps}
                {...getPopupProps(open)}
              >
                <div className="grid gap-1">
                  {/* The outline of the page has no place for a heading of a
                    drawing. */}
                  <ak.HovercardHeading
                    id={`${ID}-heading`}
                    render={<div role="none" />}
                    {...hovercardHeading.jsx()}
                  >
                    Ariakit
                  </ak.HovercardHeading>
                  <ak.HovercardDescription
                    id={`${ID}-description`}
                    {...hovercardDescription.jsx()}
                  >
                    Accessible components
                  </ak.HovercardDescription>
                </div>
                <a
                  href="https://github.com/ariakit/ariakit"
                  {...link.jsx({ className: "justify-self-start" })}
                >
                  View on GitHub
                </a>
              </ak.Hovercard>
            </PopupPlace>
          </div>
        </Stage>
        <HeardBar>
          <HeardLines heard={drawing?.heard} longest={longest} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <Switch
          label="aria-label of HovercardDisclosure"
          checked={hasLabel}
          onChange={(hasLabel) => {
            // Shows what the switch changes, also before the button had the
            // focus.
            onButtonRef.current = true;
            setHasLabel(hasLabel);
          }}
        />
        <DrawingStatus texts={Object.values(results)}>
          {drawing && results[getResult({ ...drawing, hasLabel })]}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultParams {
  open: boolean;
  place: Place;
  hasLabel: boolean;
}

function getResult({ open, place, hasLabel }: ResultParams) {
  if (place === "card") return "card";
  if (place === "link") return open ? "mouse" : "link";
  if (!hasLabel) return "noName";
  return open ? "buttonOpen" : "button";
}
