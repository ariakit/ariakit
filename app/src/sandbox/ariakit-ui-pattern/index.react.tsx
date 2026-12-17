/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import {
  Pattern,
  PatternCell,
  PatternRow,
} from "@ariakit/ui/components/pattern.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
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

// The width and height of the image set the tile when $size is "auto". The
// image is a mask, so only its opaque pixels matter.
const plusTile = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20"><path d="M10 6v8M6 10h8" stroke="black" stroke-width="1.5"/></svg>`,
)}")`;

const evenPlans = ["Free", "Pro", "Team"];
const oddPlans = ["Hobby", "Studio", "Agency"];

const features = [
  {
    title: "Fast builds",
    text: "Only the files that changed build again, so a small edit ships in seconds.",
  },
  {
    title: "Calm colors",
    text: "Every color comes from the layer behind it, so dark and light themes match.",
  },
];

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
        title="Image at its own size"
        description='$size="auto" gives an image tile the width of the image, and the height follows its aspect ratio.'
        stretch
        code={`
          <Pattern $image={plusTile} $size="auto" />
        `}
      >
        <Pattern $image={plusTile} $size="auto" className={box} />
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
        title="Fades toward a corner"
        description="A fade toward a corner fades the pattern toward the two edges that meet there, and keeps it whole at the opposite corner."
        stretch
        code={`
          <Pattern $fade="top-start" />
          <Pattern $fade="bottom-end" />
        `}
      >
        <Pattern $kind="grid" $size={6} $fade="top-start" className={box} />
        <Pattern $kind="graph" $fade="bottom-end" className={box} />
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

      <Example
        title="Cells at the start"
        description='Cells with $justify="start" round to one module and keep their content at the start, so stacked cells share one text edge.'
        wide
        stretch
        code={`
          <Pattern $kind="grid" cells>
            <PatternCell $justify="start">Plan the week</PatternCell>
            <PatternCell $justify="start">Drag tasks between days.</PatternCell>
            <PatternCell $justify="start">
              <Button>Open planner</Button>
            </PatternCell>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $size={6} cells className="py-6">
          <PatternCell $justify="start">
            <Text className="text-lg font-semibold">Plan the week</Text>
          </PatternCell>
          <PatternCell $justify="start">
            <Text render={<p />} $ink={70}>
              Drag tasks between days.
            </Text>
          </PatternCell>
          <PatternCell $justify="start">
            <Button $border>Open planner</Button>
          </PatternCell>
        </Pattern>
      </Example>

      <Example
        title="Cells from the start edge"
        description='With $center={false}, the grid starts at the start edge of the pattern. The text of a cell sits one $px from that edge, so text outside the pattern with the same room at its side lines up with it. A cell with $justify="stretch" fills its row, so a paragraph wraps at the end of the grid.'
        wide
        stretch
        code={`
          <p className="px-4">Changelog</p>
          <Pattern $kind="graph" $center={false} cells>
            <PatternCell $justify="start">Version 4.2</PatternCell>
            <PatternCell $justify="stretch">
              <p>Faster builds, new color tokens, ...</p>
            </PatternCell>
          </Pattern>
        `}
      >
        <div className="grid">
          {/* The room of a cell at its sides, so this text lines up with the
              text of the cells. */}
          <Text render={<p />} $ink={70} className="px-4 pb-2 text-sm">
            Changelog
          </Text>
          <Pattern $kind="graph" $center={false} cells className="pb-6">
            <PatternCell $justify="start">
              <Text className="text-lg font-semibold">Version 4.2</Text>
            </PatternCell>
            <PatternCell $justify="stretch" $py={2}>
              <Text render={<p />} $ink={70}>
                Faster builds, new color tokens, and a calmer dark theme. Every
                change in this version, with notes on how to update.
              </Text>
            </PatternCell>
          </Pattern>
        </div>
      </Example>

      <Example
        title="Cards in a row"
        description="Cells with $columns in a PatternRow keep their width and center as a group. When their modules add up to an odd number, the spare module stays after the last card."
        wide
        stretch
        code={`
          <Pattern $kind="grid" cells>
            <PatternRow render={<ul />}>
              <PatternCell $columns={6} render={<li />}>Free</PatternCell>
              <PatternCell $columns={6} render={<li />}>Pro</PatternCell>
              <PatternCell $columns={6} render={<li />}>Team</PatternCell>
            </PatternRow>
            <PatternRow $space={1} render={<ul />}>
              <PatternCell $columns={5} render={<li />}>Hobby</PatternCell>
              <PatternCell $columns={5} render={<li />}>Studio</PatternCell>
              <PatternCell $columns={5} render={<li />}>Agency</PatternCell>
            </PatternRow>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $size={6} cells className="py-6">
          <PatternRow render={<ul aria-label="Plans on six columns" />}>
            {evenPlans.map((plan) => (
              <PatternCell key={plan} $columns={6} $py={3} render={<li />}>
                {plan}
              </PatternCell>
            ))}
          </PatternRow>
          <PatternRow
            $space={1}
            render={<ul aria-label="Plans on five columns" />}
          >
            {oddPlans.map((plan) => (
              <PatternCell key={plan} $columns={5} $py={3} render={<li />}>
                {plan}
              </PatternCell>
            ))}
          </PatternRow>
        </Pattern>
      </Example>

      <Example
        title="Stretched cards with columns"
        description='Cells with $columns keep their width in a PatternRow, also with $justify="stretch", so cards that share the props of a stretched cell stay side by side.'
        wide
        stretch
        code={`
          <Pattern $kind="grid" cells>
            <PatternRow render={<ul />}>
              <PatternCell $columns={6} $justify="stretch" render={<li />}>
                Free
              </PatternCell>
              …
            </PatternRow>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $size={6} cells className="py-6">
          <PatternRow render={<ul aria-label="Stretched plans" />}>
            {evenPlans.map((plan) => (
              <PatternCell
                key={plan}
                $columns={6}
                $justify="stretch"
                $py={3}
                render={<li />}
              >
                {plan}
              </PatternCell>
            ))}
          </PatternRow>
        </Pattern>
      </Example>

      <Example
        title="Long text in a row"
        description="Cells in a PatternRow are never wider than the row, so long text wraps, also in a browser without calc-size(), where the cells hug their content."
        stretch
        code={`
          <Pattern $kind="grid" cells>
            <PatternRow>
              <PatternCell>
                <strong>Fast builds</strong>
                <Text>Only the files that changed build again, ...</Text>
              </PatternCell>
              <PatternCell>
                <strong>Calm colors</strong>
                <Text>Every color comes from the layer behind it, ...</Text>
              </PatternCell>
            </PatternRow>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $size={6} cells className="py-6">
          <PatternRow>
            {features.map((feature) => (
              <PatternCell key={feature.title} $py={2}>
                <strong className="block">{feature.title}</strong>
                <Text $ink={70} className="block text-sm">
                  {feature.text}
                </Text>
              </PatternCell>
            ))}
          </PatternRow>
        </Pattern>
      </Example>

      <Example
        title="Inline text in a cell"
        description="The content of a cell is a block, so text with strong words or a link stays on its lines."
        wide
        stretch
        code={`
          <Pattern $kind="grid" cells>
            <PatternCell>
              Trusted by <strong>40k</strong> teams.{" "}
              <a href="#stories">Read their stories</a>.
            </PatternCell>
          </Pattern>
        `}
      >
        <Pattern $kind="grid" $size={6} cells className="py-6">
          <PatternCell>
            Trusted by <strong>40k</strong> teams.{" "}
            <a href="#stories" className="underline">
              Read their stories
            </a>
            .
          </PatternCell>
        </Pattern>
      </Example>
    </ExampleGrid>
  );
}
