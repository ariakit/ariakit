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
  SlotFrame,
  SlotFrameSlot,
  SlotFrameText,
} from "@ariakit/ui/components/slot-frame.ariakit.react";
import { IconCheck, IconX } from "@tabler/icons-react";
import type { ReactNode } from "react";
import { Drawing, DrawingBox } from "./drawing.react.tsx";

const verdicts = {
  do: {
    name: "Do",
    layer: "success",
    icon: <IconCheck aria-hidden stroke={3} />,
  },
  dont: {
    name: "Don’t",
    layer: "danger",
    icon: <IconX aria-hidden stroke={3} />,
  },
} as const;

interface DoDontCase {
  /** What to do or not to do, and why, in one or two short sentences. */
  text: ReactNode;
  /** The live components, which people can hover, press, and focus. */
  children: ReactNode;
}

export interface DoDontDrawingProps {
  label: string;
  /**
   * Whether the drawing goes from one gutter of main to the other, for scenes
   * that need more room. Its file name then needs the Spread suffix.
   */
  full?: boolean;
  do: DoDontCase;
  dont: DoDontCase;
}

/**
 * The same small scene twice, once done well and once with a mistake. Change
 * only one thing between the two, so that people see at once what it is.
 * @example
 * <DoDontDrawing
 *   label="One main action and three main actions"
 *   do={{ text: "Give one action the color.", children: <Scene /> }}
 *   dont={{ text: "Nothing stands out.", children: <Scene filled /> }}
 * />
 */
export function DoDontDrawing({ label, full, ...cases }: DoDontDrawingProps) {
  return (
    <Drawing label={label} full={full}>
      <DrawingBox className="@container/do-dont">
        <div className="grid divide-y divide-(--ak-edge) @[37rem]/do-dont:grid-cols-2 @[37rem]/do-dont:divide-x @[37rem]/do-dont:divide-y-0">
          {(["do", "dont"] as const).map((key) => (
            <Case key={key} verdict={key} {...cases[key]} />
          ))}
        </div>
      </DrawingBox>
    </Drawing>
  );
}

interface CaseProps extends DoDontCase {
  verdict: keyof typeof verdicts;
}

function Case({ verdict, text, children }: CaseProps) {
  const { name, layer, icon } = verdicts[verdict];
  return (
    // The two cases share their rows, so the lines above the texts are one line,
    // also when one text is longer.
    <div
      data-verdict={verdict}
      className="row-span-2 grid min-w-0 grid-rows-subgrid"
    >
      <div
        role="group"
        aria-label={name}
        className="grid min-h-48 grid-cols-[minmax(0,1fr)] place-items-center border-b border-(--ak-edge) px-2 py-8"
      >
        {children}
      </div>
      {/* The slot lines up with the first line, also when the text wraps. */}
      <SlotFrame $p={4} className="text-sm">
        <SlotFrameSlot $layer={layer} $size="xl" $rounded="full" aria-hidden>
          {icon}
        </SlotFrameSlot>
        <SlotFrameText render={<p />} $ink={80} className="text-pretty">
          <strong className="ak-ink-100 font-medium">{name}:</strong> {text}
        </SlotFrameText>
      </SlotFrame>
    </div>
  );
}
