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
import {
  IconCheck,
  IconDeviceFloppy,
  IconLoader2,
  IconX,
} from "@tabler/icons-react";
import type { ReactNode } from "react";
import { useRef, useState } from "react";
import { Choice, Switch } from "../controls.react.tsx";
import {
  Drawing,
  DrawingBox,
  DrawingControls,
  DrawingStatus,
} from "../drawing.react.tsx";
import { Hatch, Ink, Lines, Outline, Span, Tag } from "../marks.react.tsx";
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

type State = "idle" | "saving" | "saved";

const texts: Record<State, string> = {
  idle: "Save changes",
  saving: "Saving…",
  saved: "Saved",
};

const icons: Record<State, ReactNode> = {
  idle: <IconDeviceFloppy aria-hidden />,
  saving: <IconLoader2 aria-hidden className="motion-safe:animate-spin" />,
  saved: <IconCheck aria-hidden />,
};

const states = ["idle", "saving", "saved"] as const;

export default function ButtonStackDetail() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [state, setState] = useState<State>("saving");
  const [stack, setStack] = useState(true);
  const width = useWidth(stageRef, 702);
  const rem = useMeasure(stageRef, getRem) ?? 16;
  const scale = getScale(width, 14 * rem, 3);

  const drawing = useMeasure(stageRef, (stage) => {
    const button = getPart(stage, "save");
    const longest = getPart(stage, "longest");
    const icon = button?.querySelector(".ui-slot-frame-slot");
    const label = button?.querySelector(".ui-button-label");
    if (!button || !longest || !icon || !label) return null;
    const shown = label.querySelector("[data-show=true]") ?? label;
    return {
      button: getBox(button, stage),
      longest: getBox(longest, stage),
      icon: getBox(icon, stage),
      text: getTextBox(shown, stage),
    };
  });
  const props = drawing && { ...drawing, scale, stack, state };

  return (
    <Drawing label="A save button and the button beside it, enlarged">
      <DrawingBox>
        <Stage ref={stageRef} overlay={props && <Overlay {...props} />}>
          <div
            className="grid place-items-center overflow-clip"
            style={{ height: `${2.5 * scale + 7}rem` }}
          >
            <div
              className="grid *:[grid-area:1/1]"
              style={{ transform: `scale(${scale})` }}
            >
              {/* The row with the longest text keeps its room, so the other
                  one moves only where the button makes it move. */}
              <div aria-hidden inert className="invisible flex gap-2">
                <Button data-part="longest">
                  <ButtonSlot>{icons.idle}</ButtonSlot>
                  <ButtonLabel>{texts.idle}</ButtonLabel>
                </Button>
                <CloseButton />
              </div>
              <div className="flex gap-2">
                <Button
                  data-part="save"
                  $border
                  // An inset edge takes no room in light and dark mode.
                  $borderType="inset"
                  onClick={() => {
                    const index = states.indexOf(state) + 1;
                    setState(states[index % states.length] ?? "idle");
                  }}
                >
                  {stack ? (
                    <>
                      <ButtonSlot $stack aria-hidden>
                        <IconDeviceFloppy data-show={state === "idle"} />
                        <IconLoader2
                          data-show={state === "saving"}
                          className="motion-safe:animate-spin"
                        />
                        <IconCheck data-show={state === "saved"} />
                      </ButtonSlot>
                      <ButtonLabel $stack>
                        {states.map((value) => (
                          <span key={value} data-show={state === value}>
                            {texts[value]}
                          </span>
                        ))}
                      </ButtonLabel>
                    </>
                  ) : (
                    <>
                      <ButtonSlot aria-hidden>{icons[state]}</ButtonSlot>
                      <ButtonLabel>{texts[state]}</ButtonLabel>
                    </>
                  )}
                </Button>
                <CloseButton onClick={() => setState("idle")} />
              </div>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <Choice
            label="State of the button"
            value={state}
            options={[
              { value: "idle", label: "Save" },
              { value: "saving", label: "Saving" },
              { value: "saved", label: "Saved" },
            ]}
            onChange={setState}
          />
          <Switch label="$stack" checked={stack} onChange={setStack} />
        </div>
        <DrawingStatus texts={longestResults}>
          {props && <Result {...props} {...getLengths(props)} />}
        </DrawingStatus>
      </DrawingControls>
    </Drawing>
  );
}

function CloseButton({ onClick }: { onClick?: () => void }) {
  return (
    <Button aria-label="Cancel" $border $borderType="inset" onClick={onClick}>
      <ButtonSlot>
        <IconX aria-hidden />
      </ButtonSlot>
    </Button>
  );
}

interface StackProps {
  button: Box;
  /** The place of a button with the longest text. */
  longest: Box;
  icon: Box;
  text: Box;
  scale: number;
  stack: boolean;
  state: State;
}

/** Returns the lengths in pixels before the zoom. */
function getLengths({ button, longest, icon, text, scale }: StackProps) {
  return {
    width: round(button.width / scale),
    before: round((text.left - icon.right) / scale),
    after: round((button.right - text.right) / scale),
    moved: round((longest.right - button.right) / scale),
  };
}

interface ResultProps extends ReturnType<typeof getLengths> {
  stack: boolean;
  state: State;
}

function Result({ stack, state, width, before, after, moved }: ResultProps) {
  const text = `“${texts[state]}”`;
  const buttonWidth = <Ink tone="guide">{width}px</Ink>;
  if (stack && state === "idle") {
    return (
      <>
        {text} is the longest text, so it sets the width of the button,{" "}
        {buttonWidth}.
      </>
    );
  }
  if (stack) {
    return (
      <>
        {text} is shorter, so it has <Ink tone="space">{before}px</Ink> before
        it and <Ink tone="space">{after}px</Ink> after it. The button is still{" "}
        {buttonWidth} wide, and Cancel stays in its place.
      </>
    );
  }
  if (moved <= 0) {
    return (
      <>
        Without <code>$stack</code>, the text of each state sets the width. Now
        it’s {buttonWidth}.
      </>
    );
  }
  return (
    <>
      Without <code>$stack</code>, {text} makes the button only {buttonWidth}{" "}
      wide, and Cancel moves by <Ink tone="space">{moved}px</Ink>.
    </>
  );
}

const sample = {
  state: "saving",
  before: 24.5,
  after: 24.5,
  moved: 24.5,
} as const;

// The longest text with the stack and without it. A line with code in it can be
// a pixel taller, so the shorter one counts too.
const longestResults = [
  <Result key="stack" {...sample} stack width={149.5} />,
  <Result key="no-stack" {...sample} stack={false} width={149.5} />,
];

function Overlay(props: StackProps) {
  const { button, longest, icon, text, stack } = props;
  const { width, before, after, moved } = getLengths(props);
  const { top, bottom, height } = button;
  const at = top - 18;
  const jumps = !stack && moved > 0;
  return (
    <>
      <Lines>
        {jumps && <Outline box={longest} tone="quiet" dashed />}
        <Span from={button.left} to={button.right} at={at} tone="guide" />
        {jumps && <Span from={button.right} to={longest.right} at={at} />}
        {stack && (
          <>
            <Hatch
              box={{
                left: icon.right,
                top,
                width: text.left - icon.right,
                height,
              }}
            />
            <Hatch
              box={{
                left: text.right,
                top,
                width: button.right - text.right,
                height,
              }}
            />
          </>
        )}
      </Lines>
      <Tag x={(button.left + button.right) / 2} y={at} tone="guide">
        {width}
      </Tag>
      {jumps && (
        <Tag x={(button.right + longest.right) / 2} y={at - 18}>
          {moved}
        </Tag>
      )}
      {stack && (
        <>
          <Tag x={(icon.right + text.left) / 2} y={bottom + 18}>
            {before}
          </Tag>
          <Tag x={(text.right + button.right) / 2} y={bottom + 18}>
            {after}
          </Tag>
        </>
      )}
    </>
  );
}
