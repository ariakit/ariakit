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
import { DialogClose } from "@ariakit/ui/components/dialog.ariakit.react";
import { button } from "@ariakit/ui/styles/button";
import {
  dialogDescription,
  dialogDisclosure,
  dialogHeading,
} from "@ariakit/ui/styles/dialog";
import { input } from "@ariakit/ui/styles/input";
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
  PopupPlace,
  readHeardIn,
  readPopup,
  shouldHide,
} from "../popup-focus.react.tsx";
import { Stage } from "../stage.react.tsx";

const ID = "dialog-drawing";

/** The longest part of a post that the line shows. */
const POST_LENGTH = 12;

const longest: Heard[][] = [
  [{ name: "Write", role: "button", states: ["opens a dialog", "collapsed"] }],
  [
    { name: "New post", role: "dialog", states: ["Everyone can read it."] },
    { name: "Dismiss popup", role: "button", states: [] },
  ],
  [
    { name: "New post", role: "dialog", states: ["Everyone can read it."] },
    {
      name: "Post",
      role: "text field",
      states: [`${"W".repeat(POST_LENGTH)}…`],
    },
  ],
];

/** Shortens what a person types in the post, so the line has room for it. */
function shorten(heard: Heard): Heard {
  if (heard.role !== "text field") return heard;
  return {
    ...heard,
    states: heard.states.map((state) => {
      // Keeps an emoji in one piece.
      const characters = Array.from(state);
      if (characters.length <= POST_LENGTH) return state;
      return `${characters.slice(0, POST_LENGTH).join("")}…`;
    }),
  };
}

const longestResult = getResult({
  open: true,
  inside: true,
  hasHeading: false,
  autoFocus: false,
});

export default function DialogFocusDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const switchesRef = useRef<HTMLDivElement>(null);
  const lastRef = useRef<Element>(null);
  const [hasHeading, setHasHeading] = useState(true);
  const [hasDescription, setHasDescription] = useState(true);
  const [autoFocus, setAutoFocus] = useState(false);
  const store = ak.useDialogStore();
  const open = ak.useStoreState(store, "open");

  const drawing = useMeasure(stageRef, (stage) => {
    const parts = readPopup(stage, ID, lastRef);
    if (!parts) return null;
    const { popup, control, initial, focused, open, inside } = parts;
    const getWay = (name: string, to: Element) =>
      getWayAround({
        name,
        from: getBox(focused, stage),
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
    }
    return {
      open,
      inside,
      heard: readHeardIn(popup, focused).map(shorten),
      marks: {
        focused: getFocusedBox(focused, stage),
        target: open ? null : getRoundBox(initial, stage),
        ways,
      },
    };
  });

  return (
    <Drawing label="Where the focus goes when a dialog opens and closes, and what a screen reader reads">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={drawing && <FocusMarks {...drawing.marks} />}
        >
          <div className="grid justify-items-center gap-8 px-9 pt-8 pb-10">
            <ak.DialogDisclosure
              store={store}
              id={`${ID}-control`}
              {...dialogDisclosure.jsx({ $lightnessPush: true })}
            >
              Write
            </ak.DialogDisclosure>
            <PopupPlace open={open}>
              <ak.Dialog
                store={store}
                id={ID}
                // The page around the drawing stays usable.
                modal={false}
                hideOnInteractOutside={(event) =>
                  shouldHide(event, switchesRef)
                }
                {...getPopupProps(open)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="grid gap-1">
                    {/* The outline of the page has no place for a heading of a
                      drawing. */}
                    {hasHeading ? (
                      <ak.DialogHeading
                        id={`${ID}-heading`}
                        render={<div role="none" />}
                        {...dialogHeading.jsx()}
                      >
                        New post
                      </ak.DialogHeading>
                    ) : (
                      <div {...dialogHeading.jsx()}>New post</div>
                    )}
                    {hasDescription ? (
                      <ak.DialogDescription
                        id={`${ID}-description`}
                        {...dialogDescription.jsx()}
                      >
                        Everyone can read it.
                      </ak.DialogDescription>
                    ) : (
                      <p {...dialogDescription.jsx()}>Everyone can read it.</p>
                    )}
                  </div>
                  <DialogClose />
                </div>
                <ak.Focusable
                  autoFocus={autoFocus}
                  render={<textarea aria-label="Post" rows={2} />}
                  {...input.jsx({ className: "resize-none" })}
                />
                <ak.DialogDismiss
                  {...button.jsx({
                    $layer: "brand",
                    className: "justify-self-end",
                  })}
                >
                  Publish
                </ak.DialogDismiss>
              </ak.Dialog>
            </PopupPlace>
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
              label="DialogHeading"
              checked={hasHeading}
              onChange={setHasHeading}
            />
            <Switch
              label="DialogDescription"
              checked={hasDescription}
              onChange={setHasDescription}
            />
            <Switch
              label="autoFocus"
              checked={autoFocus}
              onChange={(autoFocus) => {
                // It changes where the focus goes the next time.
                store.hide();
                setAutoFocus(autoFocus);
              }}
            />
          </div>
          <DrawingStatus texts={[longestResult]}>
            {drawing && getResult({ ...drawing, hasHeading, autoFocus })}
          </DrawingStatus>
        </DrawingControls>
      </div>
    </Drawing>
  );
}

interface ResultParams {
  open: boolean;
  inside: boolean;
  hasHeading: boolean;
  autoFocus: boolean;
}

function getResult({ open, inside, hasHeading, autoFocus }: ResultParams) {
  if (!open) {
    const target = autoFocus
      ? "the text field, because it has autoFocus"
      : "the first control, which is the close button";
    return `Enter or Space opens the dialog, and the focus goes to ${target}.`;
  }
  const way = inside
    ? "goes back to the button that opened it"
    : "stays where it is";
  const result = `Escape closes the dialog, and the focus ${way}.`;
  if (hasHeading) return result;
  return `${result} Without DialogHeading, the title doesn’t name the dialog.`;
}
