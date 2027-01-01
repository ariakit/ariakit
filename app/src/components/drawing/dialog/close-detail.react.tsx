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
  DialogHeader,
  DialogHeaderContent,
} from "@ariakit/ui/components/dialog.ariakit.react";
import { useRef, useState } from "react";
import { Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Outline, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import { getBox, round, useMeasure, useWidth } from "../measure.ts";
import { TextLines } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";
import {
  getSpecimenDialog,
  SpecimenDialog,
  SpecimenHeading,
} from "./specimen-dialog.react.tsx";

const PADDINGS = [2, 3, 4, 5, 6] as const;
const MARGIN = 24;
const HEIGHT = 300;

/** Reads the radius of the top right corner, before a transform. */
function getEndRadius(element: Element) {
  const { borderTopRightRadius } = getComputedStyle(element);
  return Number.parseFloat(borderTopRightRadius) || 0;
}

export default function DialogCloseDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [padding, setPadding] = useState<(typeof PADDINGS)[number]>(4);
  const width = useWidth(stageRef, 702);

  const drawing = useMeasure(stageRef, (stage) => {
    const { fontSize } = getComputedStyle(stage.ownerDocument.documentElement);
    const rem = Number.parseFloat(fontSize);
    const dialog = getSpecimenDialog(stage);
    const button = dialog?.querySelector("[data-dialog-dismiss]");
    if (!dialog || !button) return { rem, corner: null };
    return {
      rem,
      corner: {
        dialog: getBox(dialog, stage),
        // In dark mode and with forced colors, the edge of the dialog is a
        // border, which is not a part of the space around the button.
        edge: Number.parseFloat(getComputedStyle(dialog).borderTopWidth) || 0,
        dialogRadius: getEndRadius(dialog),
        button: getBox(button, stage),
        buttonRadius: getEndRadius(button),
      },
    };
  });

  // The dialog has the same size on the stage at any font size of the page.
  const scale = ((width < 480 ? 2 : 4) * 16) / (drawing?.rem ?? 16);
  // The end of the dialog is below the stage.
  const windowHeight = (HEIGHT * 1.5) / scale;
  const corner = drawing?.corner;

  return (
    <Drawing label="The close button in the corner of a dialog, enlarged">
      <DrawingBox>
        <Stage
          ref={stageRef}
          overlay={corner && <Overlay {...corner} scale={scale} />}
        >
          <div className="overflow-clip" style={{ height: HEIGHT }}>
            <div
              className="relative origin-top-left"
              style={{
                width: width / scale,
                height: windowHeight,
                transform: `scale(${scale})`,
              }}
            >
              <SpecimenDialog
                windowHeight={windowHeight}
                disclosure="Open"
                $p={padding}
                $maxWidth={`${(width - MARGIN * 2) / scale}px`}
                className="grid grid-cols-1 content-start gap-4"
                style={{ marginTop: MARGIN / scale }}
              >
                <DialogHeader>
                  <DialogHeaderContent>
                    <SpecimenHeading>Edit</SpecimenHeading>
                  </DialogHeaderContent>
                  <DialogClose />
                </DialogHeader>
                <TextLines lines={4} />
              </SpecimenDialog>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-start sm:grid-cols-2">
        <Range
          label="Padding of the dialog"
          min={PADDINGS[0]}
          max={PADDINGS.at(-1) ?? PADDINGS[0]}
          value={padding}
          format={(value) => `$p={${value}}`}
          onChange={(value) => {
            const next = PADDINGS.find((padding) => padding === value);
            if (next != null) setPadding(next);
          }}
        />
        <DrawingStatus lines={3}>
          {corner && <Result {...corner} scale={scale} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface CornerProps {
  dialog: Box;
  edge: number;
  dialogRadius: number;
  button: Box;
  buttonRadius: number;
  scale: number;
}

/** Returns the space between the button and both edges of the dialog. */
function getSpaces({ dialog, edge, button, scale }: CornerProps) {
  return {
    top: round((button.top - dialog.top) / scale - edge),
    end: round((dialog.right - button.right) / scale - edge),
  };
}

function Result(props: CornerProps) {
  const { top, end } = getSpaces(props);
  if (!top && !end) {
    return "The padding has just enough room for the surface, so it fills the corner.";
  }
  const topSpace = <Ink tone="space">{top}px</Ink>;
  const endSpace = <Ink tone="space">{end}px</Ink>;
  const innerRadius = props.dialogRadius - props.edge;
  const follows = Math.abs(innerRadius - props.buttonRadius - top) < 1;
  return (
    <>
      The surface is {topSpace} from the top and {endSpace} from the side.{" "}
      {follows
        ? "Both corners turn around the same point."
        : `Its corner stays ${round(props.buttonRadius)}px round, so it doesn’t get too sharp.`}
    </>
  );
}

function Overlay(props: CornerProps) {
  const { dialog, edge, dialogRadius, button, buttonRadius, scale } = props;
  const { top, end } = getSpaces(props);
  const inner = {
    top: dialog.top + edge * scale,
    right: dialog.right - edge * scale,
  };
  return (
    <>
      <Lines>
        <Hatch
          box={{
            left: button.left,
            top: inner.top,
            width: button.width,
            height: button.top - inner.top,
          }}
        />
        <Hatch
          box={{
            left: button.right,
            top: button.top,
            width: inner.right - button.right,
            height: button.height,
          }}
        />
        <Outline
          box={button}
          tone="space"
          dashed
          radius={buttonRadius * scale}
        />
        <EndCorner box={dialog} radius={dialogRadius * scale} tone="guide" />
        <EndCorner box={button} radius={buttonRadius * scale} tone="space" />
      </Lines>
      {/* A smaller space has no room for its value, which the sentence has. */}
      {top * scale >= 16 && (
        <Tag
          x={(button.left + button.right) / 2}
          y={(inner.top + button.top) / 2}
        >
          {top}
        </Tag>
      )}
      {end * scale >= 16 && (
        <Tag
          x={(button.right + inner.right) / 2}
          y={(button.top + button.bottom) / 2}
        >
          {end}
        </Tag>
      )}
    </>
  );
}

interface EndCornerProps {
  box: Box;
  radius: number;
  tone: "guide" | "space";
}

/** The curve of a top right corner, and the point that it turns around. */
function EndCorner({ box, radius, tone }: EndCornerProps) {
  const x = box.right - radius;
  const y = box.top + radius;
  return (
    <g
      fill="none"
      className={tone === "guide" ? "stroke-brand" : "stroke-secondary"}
    >
      <path
        d={`M${x} ${box.top}A${radius} ${radius} 0 0 1 ${box.right} ${y}`}
        strokeWidth={2}
      />
      {/*
       * The ring stays visible around the dot of a corner with this center.
       */}
      {tone === "guide" ? (
        <circle cx={x} cy={y} r={5.5} />
      ) : (
        <circle cx={x} cy={y} r={3} stroke="none" className="fill-secondary" />
      )}
    </g>
  );
}
