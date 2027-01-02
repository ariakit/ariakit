/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { usePopoverStore } from "@ariakit/react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Popover,
  PopoverDisclosure,
  PopoverDismiss,
} from "@ariakit/ui/components/popover.ariakit.react";
import { useCallback, useRef, useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

// The button is in the second of only four rows, so it stays in view when
// people scroll to either end.
const classes = [
  { name: "Life drawing" },
  { name: "Pottery", note: true },
  { name: "Printmaking" },
  { name: "Weaving" },
];

interface ClassesProps {
  /** Whether the popover renders outside of the scroll area. */
  portal?: boolean;
}

function Classes({ portal = false }: ClassesProps) {
  const sceneRef = useRef<HTMLDivElement>(null);
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);
  const [used, setUsed] = useState(false);
  const popover = usePopoverStore({ placement: "bottom-end" });
  const buttonRef = useCallback(
    (button: HTMLButtonElement | null) => {
      if (!button) return;
      // The server can't place the popover, so it opens when the button is
      // there. Without the button as its disclosure, Ariakit takes the focused
      // element of the page for it.
      popover.setAnchorElement(button);
      popover.setDisclosureElement(button);
      popover.show();
    },
    [popover],
  );
  return (
    // The popover stays in the scene, as it stays in the window on a page.
    <div
      ref={sceneRef}
      className="relative isolate -my-8 w-full overflow-clip px-1 pt-8 pb-26 text-sm"
    >
      <Frame
        $lighten
        $border
        $rounded="xl"
        className="mx-auto w-64 max-w-full shadow-sm"
      >
        <ul className="relative h-39 divide-y divide-(--ak-edge) overflow-y-auto">
          {classes.map(({ name, note }) => (
            <li key={name} className="flex h-11 items-center px-3">
              {name}
              {note && (
                <PopoverDisclosure
                  ref={buttonRef}
                  store={popover}
                  $size="sm"
                  $lightnessPush
                  className="ms-auto"
                  onClick={() => setUsed(true)}
                >
                  Note
                </PopoverDisclosure>
              )}
              {note && (
                <Popover
                  store={popover}
                  aria-label="Note for Pottery"
                  portal={portal}
                  // The end of a page would be outside of the scene.
                  portalElement={portalElement}
                  // So the edge of the area doesn't move one of the two.
                  shift={0}
                  // The room of the scene is below the button.
                  flip={false}
                  autoFocusOnShow={used}
                  hideOnInteractOutside={false}
                  // With the page as a part of it, it isn't above the menu of
                  // the site, which then closes on Escape.
                  getPersistentElements={() => [document.body]}
                  // Escape in the rest of the page isn't for this popover.
                  hideOnEscape={(event) => {
                    const { target } = event;
                    if (!(target instanceof Node)) return false;
                    return !!sceneRef.current?.contains(target);
                  }}
                  $p={3}
                  className="grid w-44 max-w-(--popover-available-width) justify-items-start gap-3 text-sm"
                >
                  <p>Meet at the side door. We have aprons for you.</p>
                  <PopoverDismiss $size="sm" $lightnessPush>
                    Got it
                  </PopoverDismiss>
                </Popover>
              )}
            </li>
          ))}
        </ul>
      </Frame>
      <div ref={setPortalElement} />
    </div>
  );
}

export default function PopoverScrollAreaDetail() {
  return (
    <DoDontDrawing
      label="A popover over the edge of a scroll area and one that the edge cuts off"
      do={{
        text: (
          <>
            Set <code className="font-mono text-[0.9em]">portal</code> on a
            popover in a scroll area. It opens over the edge, so people see all
            of it.
          </>
        ),
        children: <Classes portal />,
      }}
      dont={{
        text: "Leave the popover in the scroll area. The edge cuts off its text and its button.",
        children: <Classes />,
      }}
    />
  );
}
