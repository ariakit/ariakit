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
import { button } from "@ariakit/ui/styles/button";
import { tooltip } from "@ariakit/ui/styles/tooltip";
import { IconBookmark } from "@tabler/icons-react";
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
import { getBox, useMeasure } from "../measure.ts";
import type { FocusWay } from "../popup-focus.react.tsx";
import {
  FocusMarks,
  getFocusedBox,
  getWayBack,
  getWayOver,
} from "../popup-focus.react.tsx";
import { Stage } from "../stage.react.tsx";

const ID = "tooltip-drawing";

const longest: Heard[][] = [
  [{ name: "Bookmark", role: "button", states: ["Save for later"] }],
];

const longestResult = getResult({
  open: true,
  hasFocus: false,
  reached: false,
  hasLabel: false,
});

export default function TooltipFocusDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<Element>(null);
  const [hasLabel, setHasLabel] = useState(true);
  const [hasDescription, setHasDescription] = useState(true);
  const store = ak.useTooltipStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const previous = stage.querySelector(`#${ID}-previous`);
    const anchor = stage.querySelector(`#${ID}-anchor`);
    if (!previous || !anchor) return null;
    const { activeElement } = stage.ownerDocument;
    // The switches below the drawing take the focus, but the drawing is still
    // about the last button.
    if (activeElement === previous || activeElement === anchor) {
      lastRef.current = activeElement;
    }
    const focused = lastRef.current ?? previous;
    const reached = focused === anchor;
    // The mouse can also show the tooltip while a switch has the focus.
    const hasFocus = activeElement === anchor;
    const from = getBox(focused, stage);
    const ways: FocusWay[] = [];
    if (!reached) {
      ways.push(getWayOver("Tab", from, getBox(anchor, stage)));
    } else if (open && hasFocus) {
      ways.push(getWayBack("Escape", from, "bottom"));
    }
    return {
      open,
      hasFocus,
      reached,
      heard: [readHeard(focused)],
      marks: { focused: getFocusedBox(focused, stage), ways },
    };
  });

  return (
    <Drawing label="What the keys do with a tooltip, and what a screen reader reads for its button">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <FocusMarks {...drawing.marks} />}
        >
          <div className="flex justify-center gap-2 px-4 pt-18 pb-14">
            <ak.Button
              id={`${ID}-previous`}
              {...button.jsx({ $lightnessPush: true })}
            >
              Reply
            </ak.Button>
            <ak.TooltipProvider store={store}>
              <ak.TooltipAnchor
                id={`${ID}-anchor`}
                aria-label={hasLabel ? "Bookmark" : undefined}
                aria-describedby={hasDescription ? ID : undefined}
                render={<ak.Button {...button.jsx({ $lightnessPush: true })} />}
              >
                <ButtonSlot>
                  <IconBookmark aria-hidden />
                </ButtonSlot>
              </ak.TooltipAnchor>
              {/* The arrow of the Escape key is below the button. */}
              <ak.Tooltip
                id={ID}
                flip={false}
                portal={false}
                {...tooltip.jsx()}
              >
                Save for later
              </ak.Tooltip>
            </ak.TooltipProvider>
          </div>
        </Stage>
        <HeardBar>
          <HeardLines heard={drawing?.heard} longest={longest} />
        </HeardBar>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap gap-x-8 gap-y-3">
          <Switch
            label="aria-label"
            checked={hasLabel}
            onChange={setHasLabel}
          />
          <Switch
            label="aria-describedby"
            checked={hasDescription}
            onChange={setHasDescription}
          />
        </div>
        <DrawingStatus texts={[longestResult]}>
          {drawing && getResult({ ...drawing, hasLabel })}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface ResultParams {
  open: boolean;
  /** Whether the button with the tooltip has the focus. */
  hasFocus: boolean;
  /** Whether its button is the last one that had the focus. */
  reached: boolean;
  hasLabel: boolean;
}

function getResult({ open, hasFocus, reached, hasLabel }: ResultParams) {
  const getMove = () => {
    if (hasFocus) {
      return open
        ? "Escape hides the tooltip, and the focus stays on the button."
        : "The tooltip is hidden, and the focus is still on the button.";
    }
    if (open) {
      return "With the mouse, the tooltip shows after a moment, and the focus stays where it is.";
    }
    return reached
      ? "The tooltip is hidden, and it shows again when the button gets the focus."
      : "The Tab key goes to the icon button, and its tooltip shows at once.";
  };
  if (hasLabel) return getMove();
  return `${getMove()} Without aria-label, the button has no name, because the tooltip doesn’t name it.`;
}
