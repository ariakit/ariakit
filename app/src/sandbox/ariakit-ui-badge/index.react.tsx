/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Avatar } from "@ariakit/ui/components/avatar.ariakit.react";
import {
  Badge,
  BadgeLabel,
  BadgeSlot,
} from "@ariakit/ui/components/badge.ariakit.react";
import { Checkbox } from "@ariakit/ui/components/checkbox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { Heading } from "@ariakit/ui/components/heading.ariakit.react";
import { Text } from "@ariakit/ui/components/text.ariakit.react";
import {
  IconAlertTriangle,
  IconArrowRight,
  IconCalendar,
  IconCheck,
} from "@tabler/icons-react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const newItemCount = 3;

export default function BadgeExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Default"
        description="A small pill with a neutral fill. In forced colors, a border keeps the badge visible when the fill disappears."
        code={`
          <Badge>
            <BadgeLabel>Draft</BadgeLabel>
          </Badge>
        `}
      >
        <Badge>
          <BadgeLabel>Draft</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Brand"
        description="The first badge uses the brand color for the tint and text. The second adds an inset ring in the same hue without changing its size."
        code={`
          <Badge $layer="brand">
            <BadgeLabel>Beta</BadgeLabel>
          </Badge>
          <Badge $layer="brand" $border>
            <BadgeLabel>Beta</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand">
          <BadgeLabel>Beta</BadgeLabel>
        </Badge>
        <Badge $layer="brand" $border>
          <BadgeLabel>Beta</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Custom color"
        description="Any CSS color can set the tint and text color."
        code={`
          <Badge $layer="#635bff">
            <BadgeLabel>Enterprise</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="#635bff">
          <BadgeLabel>Enterprise</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Solid"
        description="Without the mix, the badge paints its color at full strength, and the text changes to stay readable."
        code={`
          <Badge $layer="brand" $mix={0}>
            <BadgeLabel>New</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand" $mix={0}>
          <BadgeLabel>New</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Inverted"
        description="A neutral badge with high contrast: dark on a light surface, and light on a dark one."
        code={`
          <Badge $invert>
            <BadgeLabel>Archived</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $invert>
          <BadgeLabel>Archived</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Outline"
        description="A see-through badge with a neutral ring that shows on every surface."
        code={`
          <Badge $layer="transparent" $border $edgeWeight="normal">
            <BadgeLabel>Optional</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="transparent" $border $edgeWeight="normal">
          <BadgeLabel>Optional</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Flat tint"
        description="Setting the border to false removes it even in forced colors."
        code={`
          <Badge $layer="warning" $border={false}>
            <BadgeLabel>Needs review</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="warning" $border={false}>
          <BadgeLabel>Needs review</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Strong ring"
        description="A wider, heavier ring for a badge that must stand out."
        code={`
          <Badge $layer="danger" $border={2} $edgeWeight="bold">
            <BadgeLabel>Blocked</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="danger" $border={2} $edgeWeight="bold">
          <BadgeLabel>Blocked</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Raw ring"
        description="The ring paints the exact color of the badge, at full strength."
        code={`
          <Badge $layer="brand" $border $edgeRaw>
            <BadgeLabel>Verified</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand" $border $edgeRaw>
          <BadgeLabel>Verified</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Dashed border"
        description="A dashed border instead of the ring. A border adds to the size of the badge, and a ring does not."
        code={`
          <Badge $layer="brand" $borderType="dashed">
            <BadgeLabel>Plus</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand" $borderType="dashed">
          <BadgeLabel>Plus</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Hue"
        description="A hue changes the tint, the ring and the text together."
        code={`
          <Badge $layer="brand" $hue="green" $border>
            <BadgeLabel>Approved</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand" $hue="green" $border>
          <BadgeLabel>Approved</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Tag shape"
        description="A smaller radius makes the badge read as a tag."
        code={`
          <Badge $layer="secondary" $rounded="md">
            <BadgeLabel>v2.4.0</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="secondary" $rounded="md">
          <BadgeLabel>v2.4.0</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Large"
        description="A larger font scales the padding, the radius and the slots with it."
        code={`
          <Badge $layer="brand" $size="lg">
            <BadgeLabel>Pro</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="brand" $size="lg">
          <BadgeLabel>Pro</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Counts"
        description="Use $round for numbers. A single digit keeps a round shape, and longer counts can grow."
        code={`
          <Badge $round><BadgeLabel>1</BadgeLabel></Badge>
          <Badge $round><BadgeLabel>8</BadgeLabel></Badge>
          <Badge $round><BadgeLabel>128</BadgeLabel></Badge>
        `}
      >
        <div className="flex items-center gap-3">
          <Badge $round>
            <BadgeLabel>1</BadgeLabel>
          </Badge>
          <Badge $round>
            <BadgeLabel>8</BadgeLabel>
          </Badge>
          <Badge $round>
            <BadgeLabel>128</BadgeLabel>
          </Badge>
        </div>
      </Example>

      <Example
        title="Count sizes"
        description="The minimum width follows the font, padding, and border."
        code={`
          <Badge $round $size="lg"><BadgeLabel>1</BadgeLabel></Badge>
          <Badge $round $p={2} $borderType="border" $border={2}>
            <BadgeLabel>2</BadgeLabel>
          </Badge>
          <Badge $p="none"><BadgeLabel>3</BadgeLabel></Badge>
        `}
      >
        <div className="flex items-center gap-3">
          <Badge $round $size="lg">
            <BadgeLabel>1</BadgeLabel>
          </Badge>
          <Badge $round $p={2} $borderType="border" $border={2}>
            <BadgeLabel>2</BadgeLabel>
          </Badge>
          <Badge $p="none">
            <BadgeLabel>3</BadgeLabel>
          </Badge>
        </div>
      </Example>

      <Example
        title="Shape padding"
        description="A pill and a tag have the same side padding, but text at the round ends of a pill moves in further than at the corners of a tag. An explicit padding value applies to either shape."
        code={`
          <Badge><BadgeLabel>New</BadgeLabel></Badge>
          <Badge $rounded="md"><BadgeLabel>New</BadgeLabel></Badge>
          <Badge $px="sm"><BadgeLabel>New</BadgeLabel></Badge>
        `}
      >
        <div className="flex items-center gap-3">
          <Badge>
            <BadgeLabel>New</BadgeLabel>
          </Badge>
          <Badge $rounded="md">
            <BadgeLabel>New</BadgeLabel>
          </Badge>
          <Badge $px="sm">
            <BadgeLabel>New</BadgeLabel>
          </Badge>
        </div>
      </Example>

      <Example
        title="In running text"
        description="The badge sits on the line of the text around it and keeps its own width."
        code={`
          Release notes
          <Badge $layer="brand">
            <BadgeLabel>v0.2</BadgeLabel>
          </Badge>
          are out.
        `}
      >
        <p>
          Release notes{" "}
          <Badge $layer="brand">
            <BadgeLabel>v0.2</BadgeLabel>
          </Badge>{" "}
          are out.
        </p>
      </Example>

      <Example
        title="Auto size in a heading"
        description="The badge takes its font size from the heading around it."
        code={`
          <Heading $level={3}>
            Changelog
            <Badge $layer="brand" $size="auto">
              <BadgeLabel>Latest</BadgeLabel>
            </Badge>
          </Heading>
        `}
      >
        <Heading $level={3}>
          Changelog{" "}
          <Badge $layer="brand" $size="auto">
            <BadgeLabel>Latest</BadgeLabel>
          </Badge>
        </Heading>
      </Example>

      <Example
        title="Leading icon"
        description="An icon before the label, sized from the badge font and painted with the text color."
        code={`
          <Badge $layer="success">
            <BadgeSlot>
              <IconCheck aria-hidden />
            </BadgeSlot>
            <BadgeLabel>Purchased</BadgeLabel>
          </Badge>
        `}
      >
        <Badge $layer="success">
          <BadgeSlot>
            <IconCheck aria-hidden />
          </BadgeSlot>
          <BadgeLabel>Purchased</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Trailing icon"
        description="An icon after the label. The label moves its end margin to meet it."
        code={`
          <Badge $layer="brand">
            <BadgeLabel>Updates</BadgeLabel>
            <BadgeSlot>
              <IconArrowRight aria-hidden />
            </BadgeSlot>
          </Badge>
        `}
      >
        <Badge $layer="brand">
          <BadgeLabel>Updates</BadgeLabel>
          <BadgeSlot className="rtl:-scale-x-100">
            <IconArrowRight aria-hidden />
          </BadgeSlot>
        </Badge>
      </Example>

      <Example
        title="Angular icons at round ends"
        description="A triangle and a calendar reach further into the corners of their boxes than a circle, so they move away from the round end by 3/16 of their size. The badge grows by that room, and the gap to the label stays the same."
        code={`
          <Badge $layer="warning">
            <BadgeSlot $roundEndInset="md">
              <IconAlertTriangle aria-hidden />
            </BadgeSlot>
            <BadgeLabel>Warning</BadgeLabel>
          </Badge>
          <Badge>
            <BadgeLabel>Due</BadgeLabel>
            <BadgeSlot $roundEndInset="md">
              <IconCalendar aria-hidden />
            </BadgeSlot>
          </Badge>
        `}
      >
        <Badge $layer="warning">
          <BadgeSlot $roundEndInset="md">
            <IconAlertTriangle aria-hidden />
          </BadgeSlot>
          <BadgeLabel>Warning</BadgeLabel>
        </Badge>
        <Badge>
          <BadgeLabel>Due</BadgeLabel>
          <BadgeSlot $roundEndInset="md">
            <IconCalendar aria-hidden />
          </BadgeSlot>
        </Badge>
      </Example>

      <Example
        title="Trailing switch"
        description="A switch after the label is as far from the label as an icon."
        code={`
          <Badge render={<label />}>
            <BadgeLabel>Reduce motion</BadgeLabel>
            <Checkbox $mark="switch" defaultChecked />
          </Badge>
        `}
      >
        <Badge render={<label />}>
          <BadgeLabel>Reduce motion</BadgeLabel>
          <Checkbox $mark="switch" defaultChecked />
        </Badge>
      </Example>

      <Example
        title="Decorative icon"
        description="Hide a decorative symbol that repeats the badge label."
        code={`
          <Badge>
            <BadgeSlot aria-hidden>★</BadgeSlot>
            <BadgeLabel>Featured</BadgeLabel>
          </Badge>
        `}
      >
        <Badge>
          <BadgeSlot aria-hidden>★</BadgeSlot>
          <BadgeLabel>Featured</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Meaningful icon"
        description="Label an icon when it adds information to the badge."
        code={`
          <Badge>
            <BadgeSlot role="img" aria-label="Starred">
              ★
            </BadgeSlot>
            <BadgeLabel>Project</BadgeLabel>
          </Badge>
        `}
      >
        <Badge>
          <BadgeSlot role="img" aria-label="Starred">
            ★
          </BadgeSlot>
          <BadgeLabel>Project</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Avatar"
        description="A round avatar in a box slot paints its own surface behind two initials."
        code={`
          <Badge>
            <BadgeSlot $kind="box"><Avatar $layer="brand">WW</Avatar></BadgeSlot>
            <BadgeLabel>Will</BadgeLabel>
          </Badge>
        `}
      >
        <Badge>
          <BadgeSlot $kind="box">
            <Avatar $layer="brand">WW</Avatar>
          </BadgeSlot>
          <BadgeLabel>Will</BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="Trailing count"
        description="A nested badge holds a count in a smaller font."
        code={`
          <Badge $size="sm">
            <BadgeLabel>Issues</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid" $round $layer="danger">12</Badge>
            </BadgeSlot>
          </Badge>
        `}
      >
        <Badge $size="sm">
          <BadgeLabel>Issues</BadgeLabel>
          <BadgeSlot $kind="box">
            <Badge $kind="solid" $round $layer="danger">
              12
            </Badge>
          </BadgeSlot>
        </Badge>
      </Example>

      <Example
        title="Side padding in a slot"
        description="A badge in a slot fills its height, and $px still sets its side padding."
        code={`
          <Badge $size="md">
            <BadgeLabel>Default</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge>Fit</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Named</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="sm">Small</Badge>
            </BadgeSlot>
            <BadgeSlot $kind="box">
              <Badge $px="xl">Large</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Raw</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="0.25em">Length</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Icon</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="xl">
                <BadgeSlot aria-hidden>★</BadgeSlot>
                <BadgeLabel>Fit</BadgeLabel>
              </Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Round</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid" $round $px="0.5em">128</Badge>
            </BadgeSlot>
          </Badge>
        `}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge $size="md">
            <BadgeLabel>Default</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge>Fit</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Named</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="sm">Small</Badge>
            </BadgeSlot>
            <BadgeSlot $kind="box">
              <Badge $px="xl">Large</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Raw</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="0.25em">Length</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Icon</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $px="xl">
                <BadgeSlot aria-hidden>★</BadgeSlot>
                <BadgeLabel>Fit</BadgeLabel>
              </Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="md">
            <BadgeLabel>Round</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid" $round $px="0.5em">
                128
              </Badge>
            </BadgeSlot>
          </Badge>
        </div>
      </Example>

      <Example
        title="Nested in a round badge"
        description="A round badge does not pass its side padding to a badge nested in it, so both nested badges have the same width."
        code={`
          <Badge $size="sm">
            <BadgeLabel>Plain</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="sm" $round>
            <BadgeLabel>Round</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </BadgeSlot>
          </Badge>
        `}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge $size="sm">
            <BadgeLabel>Plain</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </BadgeSlot>
          </Badge>
          <Badge $size="sm" $round>
            <BadgeLabel>Round</BadgeLabel>
            <BadgeSlot $kind="box">
              <Badge $kind="solid">New</Badge>
            </BadgeSlot>
          </Badge>
        </div>
      </Example>

      <Example
        title="Truncated label"
        description="A long label ends in an ellipsis when the badge has a maximum width."
        code={`
          <Badge>
            <BadgeLabel $truncate>…</BadgeLabel>
          </Badge>
        `}
      >
        <Badge className="max-w-28">
          <BadgeLabel $truncate>
            Waiting for review from the design team
          </BadgeLabel>
        </Badge>
      </Example>

      <Example
        title="On a brand layer"
        description="On a colored surface, a plain badge lifts off the surface and stays readable."
        code={`
          <Frame $layer="brand" $rounded="xl" $p={4}>
            <Text>New dashboard</Text>
            <Badge>
              <BadgeLabel>Beta</BadgeLabel>
            </Badge>
          </Frame>
        `}
      >
        <Frame
          $layer="brand"
          $rounded="xl"
          $p={4}
          className="flex flex-wrap items-center gap-3"
        >
          <Text>New dashboard</Text>
          <Badge>
            <BadgeLabel>Beta</BadgeLabel>
          </Badge>
        </Frame>
      </Example>

      <Example
        title="Plain text children"
        description="Text and numbers go in a label automatically, including a count of zero. A badge with an icon uses its own label."
        code={`
          <Badge>Text</Badge>
          <Badge>{0}</Badge>
          <Badge>{count} new</Badge>
          <Badge>
            <BadgeSlot aria-hidden>★</BadgeSlot>
            <BadgeLabel>Icon</BadgeLabel>
          </Badge>
        `}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge>Text</Badge>
          <Badge>{0}</Badge>
          <Badge>{newItemCount} new</Badge>
          <Badge>
            <BadgeSlot aria-hidden>★</BadgeSlot>
            <BadgeLabel>Icon</BadgeLabel>
          </Badge>
        </div>
      </Example>

      <Example
        title="Solid kind"
        description="A solid badge fills with its layer color, brand by default, and has no border. Other variants still override it."
        code={`
          <Badge $kind="solid">Brand</Badge>
          <Badge $kind="solid" $layer="success">Success</Badge>
          <Badge $kind="solid" $border>Border</Badge>
        `}
      >
        <div className="flex flex-wrap items-center gap-3">
          <Badge $kind="solid">Brand</Badge>
          <Badge $kind="solid" $layer="success">
            Success
          </Badge>
          <Badge $kind="solid" $border>
            Border
          </Badge>
        </div>
      </Example>

      {/*
        This box stays last. It's taller than the other boxes in its row and has
        a fractional height, so earlier in the grid it would move the boxes in
        later rows off whole pixels and change their page captures.
       */}
      <Example
        title="Default size in a heading"
        description="The badge text is a bit smaller than the heading, and its capitals line up with the heading capitals. It keeps normal letter spacing, so the tighter letters of the heading don't crowd it."
        code={`
          <Heading $level={1}>
            Changelog
            <Badge $layer="brand">
              <BadgeLabel>Latest</BadgeLabel>
            </Badge>
          </Heading>
        `}
      >
        <Heading $level={1}>
          Changelog{" "}
          <Badge $layer="brand">
            <BadgeLabel>Latest</BadgeLabel>
          </Badge>
        </Heading>
      </Example>
    </ExampleGrid>
  );
}
