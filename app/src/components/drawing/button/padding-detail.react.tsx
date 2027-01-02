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
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import { IconPlus } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Tag } from "../marks.react.tsx";
import type { Box } from "../measure.ts";
import {
  getBox,
  getRem,
  getScale,
  getTextBox,
  round,
  useMeasure,
  useWidth,
} from "../measure.ts";
import { getPart } from "../shell-specimen.react.tsx";
import { Stage } from "../stage.react.tsx";

type Content = "both" | "icon" | "text";

const MAX_PADDING = 4;

export default function ButtonPaddingDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [content, setContent] = useState<Content>("both");
  const [padding, setPadding] = useState(2);
  const width = useWidth(stageRef, 702);
  const rem = useMeasure(stageRef, getRem) ?? 16;
  const scale = getScale(width, 11 * rem, 3.5);

  const drawing = useMeasure(stageRef, (stage) => {
    const button = stage.querySelector("button");
    if (!button) return null;
    const icon = button.querySelector(".ui-slot-frame-slot");
    const label = button.querySelector(".ui-button-label");
    const capital = getPart(stage, "capital");
    return {
      button: getBox(button, stage),
      icon: icon && getBox(icon, stage),
      text: label && getTextBox(label, stage),
      capital: capital && getBox(capital, stage),
    };
  });
  const props = drawing && { ...drawing, scale };

  return (
    <Drawing label="The space around the icon and the text of a button, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={props && <Overlay {...props} />}>
          <div
            className="grid place-items-center overflow-clip"
            style={{
              // The room for the largest padding.
              height: `${(1.5 + MAX_PADDING / 2) * scale + 6}rem`,
            }}
          >
            <div style={{ transform: `scale(${scale})` }}>
              <Button
                aria-label="New project"
                $lightnessPush
                // Forced colors would add an edge, which takes room.
                $border={false}
                $p={padding}
              >
                {content !== "text" && (
                  <ButtonSlot>
                    <IconPlus aria-hidden />
                  </ButtonSlot>
                )}
                {content !== "icon" && (
                  <ButtonLabel>
                    {/* An empty box as tall as a capital letter. */}
                    <span
                      data-part="capital"
                      className="inline-block h-[1cap] w-0"
                    />
                    New project
                  </ButtonLabel>
                )}
              </Button>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="sm:grid-cols-2">
        <div className="grid content-start gap-4">
          <Choice
            label="Content of the button"
            value={content}
            options={[
              { value: "both", label: "Icon and text" },
              { value: "icon", label: "Icon" },
              { value: "text", label: "Text" },
            ]}
            onChange={setContent}
          />
          <Range
            label="Padding"
            min={1}
            max={MAX_PADDING}
            step={0.5}
            value={padding}
            format={(value) => `$p={${value}}`}
            onChange={setPadding}
          />
        </div>
        <DrawingStatus texts={[longestResult]}>
          {props && <Result {...getLengths(props)} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

interface PaddingProps {
  button: Box;
  icon: Box | null;
  text: Box | null;
  /** The box of a capital letter of the text. */
  capital: Box | null;
  scale: number;
}

/** Returns the lengths in pixels before the zoom. */
function getLengths({ button, icon, text, capital, scale }: PaddingProps) {
  return {
    icon: icon && {
      top: round((icon.top - button.top) / scale),
      side: round((icon.left - button.left) / scale),
    },
    text: text &&
      capital && {
        above: round((capital.top - button.top) / scale),
        below: round((button.bottom - capital.bottom) / scale),
        side: round((button.right - text.right) / scale),
      },
  };
}

function Result({ icon, text }: ReturnType<typeof getLengths>) {
  return (
    <>
      {icon && (
        <>
          The icon is <Ink tone="guide">{icon.top}px</Ink> from the top and{" "}
          <Ink tone="guide">{icon.side}px</Ink> from the side
          {text ? ". " : ", so the button is a square."}
        </>
      )}
      {text && (
        <>
          The text is <Ink tone="space">{text.side}px</Ink> from the side, the
          average of the space above and below its capitals,{" "}
          <Ink tone="space">{text.above}px</Ink> and{" "}
          <Ink tone="space">{text.below}px</Ink>.
        </>
      )}
    </>
  );
}

const longestResult = (
  <Result
    icon={{ top: 24.5, side: 24.5 }}
    text={{ above: 24.5, below: 24.5, side: 24.5 }}
  />
);

function Overlay(props: PaddingProps) {
  const { button, icon, text, capital } = props;
  const lengths = getLengths(props);
  const above = button.top - 18;
  const below = button.bottom + 18;
  return (
    <>
      <Lines>
        {icon && (
          <>
            <Hatch
              box={{ ...icon, top: button.top, height: icon.top - button.top }}
              tone="guide"
            />
            <Hatch
              box={{
                ...icon,
                left: button.left,
                width: icon.left - button.left,
              }}
              tone="guide"
            />
          </>
        )}
        {text && capital && (
          <>
            <Hatch
              box={{
                ...text,
                top: button.top,
                height: capital.top - button.top,
              }}
            />
            <Hatch
              box={{
                ...text,
                top: capital.bottom,
                height: button.bottom - capital.bottom,
              }}
            />
            <Hatch
              box={{
                ...capital,
                left: text.right,
                width: button.right - text.right,
              }}
            />
          </>
        )}
      </Lines>
      {icon && lengths.icon && (
        <>
          <Tag x={icon.left + icon.width / 2} y={above} tone="guide">
            {lengths.icon.top}
          </Tag>
          <Tag x={(button.left + icon.left) / 2} y={below} tone="guide">
            {lengths.icon.side}
          </Tag>
        </>
      )}
      {text && lengths.text && (
        <>
          <Tag x={text.left + text.width / 2} y={above}>
            {lengths.text.above}
          </Tag>
          <Tag x={text.left + text.width / 2} y={below}>
            {lengths.text.below}
          </Tag>
          <Tag x={(text.right + button.right) / 2} y={below}>
            {lengths.text.side}
          </Tag>
        </>
      )}
    </>
  );
}
