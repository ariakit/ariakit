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
  ButtonGroup,
} from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Pattern } from "@ariakit/ui/components/pattern.ariakit.react";
import { frameBase } from "@ariakit/ui/styles/frame";
import { pattern } from "@ariakit/ui/styles/pattern";
import { cv } from "clava";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

// A pattern with frame variants of its own, for the recipe prop of Pattern. Its
// border takes the edge colors of the transparent layer.
const framedPattern = cv({
  extend: [pattern, frameBase],
  defaultVariants: { $layer: "transparent" },
});

const box = "h-24 w-full rounded-lg";

export default function PatternExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Centered tiles"
        description="$center starts the tiles at the center, so the partial tiles at both sides have the same size."
        stretch
        code={`
          <Pattern $kind="grid" $center />
        `}
      >
        <Pattern $kind="grid" $size={6} $center className={box} />
      </Example>

      <Example
        title="Right to left"
        description="On a right-to-left page, the tiles start at the right edge. The lines, crosses, and squares mirror a left-to-right page, and centered tiles keep the same gaps at both sides."
        stretch
        code={`
          <div dir="rtl">
            <Pattern $kind="grid" />
            <Pattern $kind="crosses" />
            <Pattern $kind="checkerboard" />
            <Pattern $kind="graph" />
            <Pattern $kind="grid" $center />
          </div>
        `}
      >
        <div dir="rtl" className="grid gap-3">
          <Pattern $kind="grid" $size={6} className={box} />
          <Pattern $kind="crosses" $size={6} className={box} />
          <Pattern $kind="checkerboard" className={box} />
          <Pattern $kind="graph" className={box} />
          <Pattern $kind="grid" $size={6} $center className={box} />
        </div>
      </Example>

      <Example
        title="Thickness"
        description="$thickness sets the line width, or the dot diameter, in pixels."
        stretch
        code={`
          <Pattern $kind="grid" $thickness={2} />
          <Pattern $kind="dots" $thickness={4} />
        `}
      >
        <Pattern $kind="grid" $size={6} $thickness={2} className={box} />
        <Pattern $kind="dots" $thickness={4} className={box} />
      </Example>

      <Example
        title="Layer variants"
        description="Layer variants on Pattern paint its background, and the pattern takes the text color of that layer."
        stretch
        code={`
          <Pattern $layer="brand">…</Pattern>
        `}
      >
        <Pattern
          $layer="brand"
          className="grid h-24 w-full place-items-center rounded-lg"
        >
          On a brand layer
        </Pattern>
      </Example>

      <Example
        title="Nested pattern"
        description="A pattern inside a tinted one takes its own text color, not the $color of the outer pattern."
        stretch
        code={`
          <Pattern $kind="stripes" $color="danger">
            <Pattern $kind="dots" />
          </Pattern>
        `}
      >
        <Pattern
          $kind="stripes"
          $color="danger"
          $opacity={28}
          className="grid rounded-lg p-4"
        >
          <Pattern $kind="dots" className={box} />
        </Pattern>
      </Example>

      <Example
        title="On a painted frame"
        description="A Pattern that renders a Frame with $layer keeps the fill of the frame, so the grid behind the card doesn't show through it."
        stretch
        code={`
          <Pattern $kind="grid">
            <Pattern
              $kind="stripes"
              $fade="start"
              render={<Frame $layer $border $rounded="xl" $p={4} />}
            >
              Billing
            </Pattern>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $opacity={30} className="grid rounded-lg p-4">
          <Pattern
            $kind="stripes"
            $fade="start"
            render={<Frame $layer $border $rounded="xl" $p={4} />}
          >
            Billing
          </Pattern>
        </Pattern>
      </Example>

      <Example
        title="Recipe with frame variants"
        description="A style recipe that extends pattern and frameBase, passed to the recipe prop, gives Pattern a border, corners, and padding of its own."
        stretch
        code={`
          const framedPattern = cv({
            extend: [pattern, frameBase],
            defaultVariants: { $layer: "transparent" },
          });
          <Pattern recipe={framedPattern} $border $rounded="xl" $p={4}>
            …
          </Pattern>
        `}
      >
        <Pattern
          recipe={framedPattern}
          $kind="graph"
          $border
          $rounded="xl"
          $p={4}
        >
          Graph paper in a frame
        </Pattern>
      </Example>

      <Example
        title="Fades centered at an edge"
        description="A radial fade at the top edge reaches across the element, and a hole at the top edge clears the pattern there."
        stretch
        code={`
          <Pattern $fade="radial" $fadeAt="top" />
          <Pattern $fade="hole" $fadeAt="50% 0%" />
        `}
      >
        <Pattern
          $kind="grid"
          $size={6}
          $fade="radial"
          $fadeAt="top"
          className={box}
        />
        <Pattern $kind="dots" $fade="hole" $fadeAt="50% 0%" className={box} />
      </Example>

      <Example
        title="On grouped controls"
        description="A Pattern that renders a control in a group covers the box of the control. The gap before the control and the space outside its round corners go to the group."
        code={`
          <ButtonGroup aria-label="Days" $gap="sm">
            <Pattern $kind="stripes" render={<Button $border />}>Mon</Pattern>
            <Pattern $kind="stripes" render={<Button $border />}>Tue</Pattern>
            <Button $border>Wed</Button>
          </ButtonGroup>
        `}
      >
        <ButtonGroup aria-label="Days" $gap="sm">
          <Pattern $kind="stripes" render={<Button $border />}>
            Mon
          </Pattern>
          <Pattern $kind="stripes" render={<Button $border />}>
            Tue
          </Pattern>
          <Button $border>Wed</Button>
        </ButtonGroup>
      </Example>
    </ExampleGrid>
  );
}
