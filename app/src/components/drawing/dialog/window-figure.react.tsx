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
  DialogClose,
  DialogDismiss,
  DialogHeader,
  DialogHeaderContent,
  DialogScroller,
} from "@ariakit/ui/components/dialog.ariakit.react";
import type { CSSProperties } from "react";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, px, useMeasure, useWidth } from "../measure.ts";
import { Scaled, TextLines } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";
import {
  getSpecimenDialog,
  SpecimenDialog,
  SpecimenHeading,
} from "./specimen-dialog.react.tsx";

type Placement = "center" | "end";

const MIN_WIDTH = 320;
const MAX_WIDTH = 768;
// A phone shows a smaller window, so the dialog isn't too small to see.
const MAX_WIDTH_PHONE = 480;
const MIN_HEIGHT = 240;
const MAX_HEIGHT = 440;
// The values are beside the window.
const MARGIN = 32;

const stageStyle: CSSProperties & Record<`--${string}`, string> = {
  margin: MARGIN,
  "--full-size": `${MAX_WIDTH} / ${MAX_HEIGHT}`,
  "--phone-size": `${MAX_WIDTH_PHONE} / ${MAX_HEIGHT}`,
};

export default function DialogWindowFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const windowRef = useRef<HTMLDivElement>(null);
  const [windowWidth, setWindowWidth] = useState(640);
  const [height, setHeight] = useState(400);
  const [placement, setPlacement] = useState<Placement>("center");
  const isPhone = useWidth(stageRef, 814) < 480;
  const maxWidth = isPhone ? MAX_WIDTH_PHONE : MAX_WIDTH;
  const width = Math.min(windowWidth, maxWidth);

  const drawing = useMeasure(stageRef, (stage) => {
    const dialog = getSpecimenDialog(stage);
    if (!dialog || !windowRef.current) return null;
    const page = getBox(windowRef.current, stage);
    const box = getBox(dialog, stage);
    const scale = page.width / width;
    // The browser gives these values in pixels, before the scale.
    const { maxWidth, maxHeight, top } = getComputedStyle(dialog);
    const isMax = (size: number, max: string) =>
      Math.abs(size / scale - Number.parseFloat(max)) < 1;
    return {
      page,
      dialog: box,
      inset: Number.parseFloat(top),
      isMaxWidth: isMax(box.width, maxWidth),
      isMaxHeight: isMax(box.height, maxHeight),
      scale,
    };
  });

  return (
    <Drawing label="A dialog in a window whose size you can change">
      <DrawingBox>
        <Stage ref={stageRef} overlay={drawing && <Overlay {...drawing} />}>
          <div className="@container/stage flow-root">
            {/* CSS sets the size of the stage, so the page doesn't move when
                the drawing hydrates or the window gets another height. */}
            <div
              className="flex aspect-(--full-size) justify-center @max-[480px]/stage:aspect-(--phone-size)"
              style={stageStyle}
            >
              <Scaled
                ref={windowRef}
                width={width}
                height={height}
                fullWidth={maxWidth}
                className="self-start ak-layer ring ring-(--ak-edge) forced-colors:outline"
              >
                <div className="grid gap-6 p-6 forced-color-adjust-none">
                  <TextLines lines={3} />
                  <TextLines lines={4} />
                  <TextLines lines={4} />
                  <TextLines lines={3} />
                </div>
                <SpecimenDialog
                  windowHeight={height}
                  disclosure="Open the dialog"
                  $placement={placement}
                  className="flex flex-col"
                >
                  <DialogHeader>
                    <DialogHeaderContent>
                      <SpecimenHeading>Terms</SpecimenHeading>
                    </DialogHeaderContent>
                    <DialogClose />
                  </DialogHeader>
                  <DialogScroller>
                    <TextLines lines={7} className="forced-color-adjust-none" />
                  </DialogScroller>
                  <div className="flex justify-end pt-2">
                    <DialogDismiss $layer="brand">Accept</DialogDismiss>
                  </div>
                </SpecimenDialog>
              </Scaled>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[repeat(auto-fit,minmax(14rem,1fr))]">
        <Range
          label="Window width"
          min={MIN_WIDTH}
          max={maxWidth}
          step={8}
          value={width}
          format={px}
          onChange={setWindowWidth}
        />
        <Range
          label="Window height"
          min={MIN_HEIGHT}
          max={MAX_HEIGHT}
          step={8}
          value={height}
          format={px}
          onChange={setHeight}
        />
        <Choice
          label="Placement"
          value={placement}
          options={[
            { value: "center", label: "Center" },
            { value: "end", label: "Side sheet" },
          ]}
          onChange={setPlacement}
        />
        <p
          role="status"
          className="ak-ink-80 min-h-10 text-sm sm:col-span-full"
        >
          {drawing && <Result {...drawing} placement={placement} />}
        </p>
      </DrawingControls>
    </Drawing>
  );
}

interface OverlayProps {
  page: Box;
  dialog: Box;
  /** The least space between the dialog and the window, before the scale. */
  inset: number;
  isMaxWidth: boolean;
  isMaxHeight: boolean;
  scale: number;
}

interface ResultProps extends OverlayProps {
  placement: Placement;
}

function Result(props: ResultProps) {
  const { dialog, inset, isMaxWidth, isMaxHeight, placement, scale } = props;
  const width = <Ink tone="guide">{px(dialog.width / scale)}</Ink>;
  const space = <Ink tone="space">{px(inset)}</Ink>;
  return (
    <>
      {isMaxWidth ? (
        <>There’s room for the whole width, {width}. </>
      ) : (
        <>
          The window is too narrow, so the dialog stays {space} from its
          sides.{" "}
        </>
      )}
      {placement === "end" ? (
        <>The sheet is as tall as the window, except for {space} at each end.</>
      ) : isMaxHeight ? (
        <>
          {isMaxWidth ? "The window" : "It"} is {!isMaxWidth && "also "}too
          short for the text, so the text scrolls between the title and the
          button.
        </>
      ) : (
        <>The dialog is as tall as its content.</>
      )}
    </>
  );
}

function Overlay({ page, dialog, inset, scale }: OverlayProps) {
  const space = inset * scale;
  const room = {
    left: page.left + space,
    top: page.top + space,
    width: page.width - space * 2,
    height: page.height - space * 2,
  };
  const touches = (gap: number) => Math.abs(gap - space) < 1;
  const start = touches(dialog.left - page.left);
  const end = touches(page.right - dialog.right);
  const top = touches(dialog.top - page.top);
  const bottom = touches(page.bottom - dialog.bottom);
  const { left, right } = page;
  const middle = (dialog.top + dialog.bottom) / 2;
  return (
    <>
      <Lines>
        <Outline box={room} dashed />
        {start && (
          <Hatch
            box={{ left, top: dialog.top, width: space, height: dialog.height }}
          />
        )}
        {end && (
          <Hatch
            box={{
              left: dialog.right,
              top: dialog.top,
              width: space,
              height: dialog.height,
            }}
          />
        )}
        {top && (
          <Hatch
            box={{
              left: dialog.left,
              top: page.top,
              width: dialog.width,
              height: space,
            }}
          />
        )}
        {bottom && (
          <Hatch
            box={{
              left: dialog.left,
              top: dialog.bottom,
              width: dialog.width,
              height: space,
            }}
          />
        )}
        <Span
          from={dialog.left}
          to={dialog.right}
          at={page.top - MARGIN / 2}
          tone="guide"
        />
      </Lines>
      <Tag
        x={(dialog.left + dialog.right) / 2}
        y={page.top - MARGIN / 2}
        tone="guide"
      >
        {Math.round(dialog.width / scale)}
      </Tag>
      {start && (
        <Tag x={left - 2} y={middle} anchor="end">
          {inset}
        </Tag>
      )}
      {end && (
        <Tag x={right + 2} y={middle} anchor="start">
          {inset}
        </Tag>
      )}
    </>
  );
}
