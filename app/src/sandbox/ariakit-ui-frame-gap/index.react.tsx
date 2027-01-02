/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import type { ButtonGroupProps } from "@ariakit/ui/components/button-group.ariakit.react";
import { ButtonGroup } from "@ariakit/ui/components/button-group.ariakit.react";
import {
  Button,
  ButtonLabel,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import type { FrameProps } from "@ariakit/ui/components/frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { IconChevronDown, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const STYLES = ["Bold", "Italic", "Underline"];

function Cards(props: FrameProps) {
  return (
    <Frame $rounded="2xl" $border className="flex" {...props}>
      {["Inbox", "Drafts", "Sent"].map((label) => (
        <Frame key={label} $layer $lightnessOffset $p={3} $rounded="xl">
          {label}
        </Frame>
      ))}
    </Frame>
  );
}

function TextStyles(props: ButtonGroupProps) {
  const [pressed, setPressed] = useState<string[]>([]);
  return (
    <ButtonGroup $border {...props}>
      {STYLES.map((label) => (
        <Button
          key={label}
          aria-pressed={pressed.includes(label)}
          onClick={() =>
            setPressed((values) =>
              values.includes(label)
                ? values.filter((value) => value !== label)
                : [...values, label],
            )
          }
        >
          <ButtonLabel>{label}</ButtonLabel>
        </Button>
      ))}
    </ButtonGroup>
  );
}

export default function FrameGapExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Gap of the padding"
        description="$gap and $gap={true} make the gap between the cards as wide as the padding."
        code={`
          <Frame $p={2} $gap className="flex">…</Frame>
          <Frame $p={4} $gap className="flex">…</Frame>
        `}
      >
        <Cards aria-label="Padding 2" role="group" $p={2} $gap />
        <Cards aria-label="Padding 4" role="group" $p={4} $gap />
      </Example>
      <Example
        title="Number and length gaps"
        description="A number scales the spacing token, like $p, and a string is a CSS length."
        code={`
          <Frame $p={2} $gap={3} className="flex">…</Frame>
          <Frame $p={2} $gap="10px" className="flex">…</Frame>
        `}
      >
        <Cards aria-label="Gap 3" role="group" $p={2} $gap={3} />
        <Cards aria-label="Gap 10px" role="group" $p={2} $gap="10px" />
      </Example>
      <Example
        title="Length gap next to a slot"
        description="A length is the gap next to slots and text alike. An icon at an end moves into the side padding, but its side that faces the label or another icon keeps the gap."
        code={`
          <Button $p="8px" $px="24px" $gap="16px">
            <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
            <ButtonLabel>Add item</ButtonLabel>
          </Button>
          <Button $p="8px" $px="24px" $gap={0}>…</Button>
          <Button $p="8px" $px="24px" $gap="4px">
            <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
            <ButtonSlot><IconChevronDown aria-hidden /></ButtonSlot>
          </Button>
          <Button $p="8px" $px="24px" $gap="4px">
            <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
            <ButtonLabel $show={false}>Add</ButtonLabel>
            <ButtonSlot><IconChevronDown aria-hidden /></ButtonSlot>
          </Button>
          <div className="@container w-64">
            <Button $p="8px" $px="24px" $gap="4px">
              <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
              <ButtonLabel $show="xs">Add</ButtonLabel>
              <ButtonSlot><IconChevronDown aria-hidden /></ButtonSlot>
            </Button>
            <Button $p="8px" $px="24px" $gap="4px">
              <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
              <ButtonLabel $show={false}>New</ButtonLabel>
              <ButtonLabel $show="xs">Add</ButtonLabel>
            </Button>
          </div>
          <div className="@container w-88">
            <Button $p="8px" $px="24px" $gap="16px">
              <ButtonLabel $show="xs">Add</ButtonLabel>
              <ButtonLabel $show="sm">item</ButtonLabel>
              <ButtonSlot><IconChevronDown aria-hidden /></ButtonSlot>
            </Button>
          </div>
        `}
      >
        <div className="flex flex-wrap gap-4">
          {(["16px", 0] as const).map((gap) => (
            <Button key={gap} $p="8px" $px="24px" $gap={gap} $border>
              <ButtonSlot>
                <IconPlus aria-hidden />
              </ButtonSlot>
              <ButtonLabel>Add item</ButtonLabel>
            </Button>
          ))}
          <Button aria-label="Add" $p="8px" $px="24px" $gap="4px" $border>
            <ButtonSlot>
              <IconPlus aria-hidden />
            </ButtonSlot>
            <ButtonSlot>
              <IconChevronDown aria-hidden />
            </ButtonSlot>
          </Button>
          <Button $p="8px" $px="24px" $gap="4px" $border>
            <ButtonSlot>
              <IconPlus aria-hidden />
            </ButtonSlot>
            <ButtonLabel $show={false}>Add</ButtonLabel>
            <ButtonSlot>
              <IconChevronDown aria-hidden />
            </ButtonSlot>
          </Button>
          {/* The container is narrower than xs, so the labels hide. */}
          <div className="@container flex w-64 flex-wrap gap-4">
            <Button $p="8px" $px="24px" $gap="4px" $border>
              <ButtonSlot>
                <IconPlus aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show="xs">Add</ButtonLabel>
              <ButtonSlot>
                <IconChevronDown aria-hidden />
              </ButtonSlot>
            </Button>
            <Button $p="8px" $px="24px" $gap="4px" $border>
              <ButtonSlot>
                <IconPlus aria-hidden />
              </ButtonSlot>
              <ButtonLabel $show={false}>New</ButtonLabel>
              <ButtonLabel $show="xs">Add</ButtonLabel>
            </Button>
          </div>
          {/* The container is between xs and sm, so only the second label
              hides. */}
          <div className="@container w-88">
            <Button $p="8px" $px="24px" $gap="16px" $border>
              <ButtonLabel $show="xs">Add</ButtonLabel>
              <ButtonLabel $show="sm">item</ButtonLabel>
              <ButtonSlot>
                <IconChevronDown aria-hidden />
              </ButtonSlot>
            </Button>
          </div>
        </div>
      </Example>
      <Example
        title="Pointer in the gap"
        description="The pointer in the gap between two buttons is on the button after it."
        code={`
          <ButtonGroup $gap={4} $border>
            <Button aria-pressed={…}>Bold</Button>
            …
          </ButtonGroup>
        `}
      >
        <TextStyles aria-label="Wide gap" $gap={4} />
        <TextStyles
          aria-label="Gap class"
          $gap="unset"
          className="ak-frame-gap-4"
        />
      </Example>
      <Example
        title="Small group in larger text"
        description="A named gap step follows the text size of the group, and its buttons take the pointer only in that gap."
        code={`
          <div className="text-2xl">
            <ButtonGroup $size={0.5} $gap="md" $border>…</ButtonGroup>
          </div>
        `}
      >
        <div className="text-2xl">
          <TextStyles aria-label="Small text" $size={0.5} $gap="md" />
        </div>
      </Example>
      <Example
        title="Group without a gap in a frame with a gap"
        description="Each frame publishes its own gap. A group without a gap reads 0px, not the gap of the frame around it, so its buttons don't take the pointer over their neighbors."
        code={`
          <Frame $gap={6} className="grid">
            <ButtonGroup $gap="unset" $border>…</ButtonGroup>
          </Frame>
        `}
      >
        <Frame $gap={6} className="grid">
          <TextStyles aria-label="Unset gap" $gap="unset" />
        </Frame>
      </Example>
      <Example
        title="Group that isn't a frame in a frame with a gap"
        description='A group with $frame={false} still publishes its own gap, or 0px with $gap="unset", so its buttons take the pointer only in that gap.'
        code={`
          <Frame $gap={6} className="grid">
            <ButtonGroup $frame={false} $gap="md" $border>…</ButtonGroup>
            <ButtonGroup $frame={false} $gap="unset" className="gap-2">…</ButtonGroup>
          </Frame>
        `}
      >
        <Frame $gap={6} className="grid">
          <TextStyles aria-label="No frame" $frame={false} $gap="md" />
          <TextStyles
            aria-label="No frame or gap"
            $frame={false}
            $gap="unset"
            className="gap-2"
          />
        </Frame>
      </Example>
    </ExampleGrid>
  );
}
