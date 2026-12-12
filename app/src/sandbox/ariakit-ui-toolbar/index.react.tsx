/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import * as ak from "@ariakit/react";
import { FloatingFrame } from "@ariakit/ui/components/floating-frame.ariakit.react";
import {
  Toolbar,
  ToolbarGroup,
  ToolbarItem,
  ToolbarLabel,
  ToolbarRadio,
  ToolbarRadioGroup,
  ToolbarSeparator,
  ToolbarSlot,
  ToolbarToggle,
} from "@ariakit/ui/components/toolbar.ariakit.react";
import type { ToolbarProps } from "@ariakit/ui/components/toolbar.ariakit.react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Hand,
  Italic,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  Underline,
  Undo2,
} from "lucide-react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";

const sizes = ["sm", "md", "lg"] as const;

function FormattingToolbar(props: ToolbarProps) {
  return (
    <Toolbar {...props}>
      <ToolbarItem aria-label="Undo">
        <ToolbarSlot>
          <Undo2 />
        </ToolbarSlot>
      </ToolbarItem>
      <ToolbarItem aria-label="Redo" disabled accessibleWhenDisabled>
        <ToolbarSlot>
          <Redo2 />
        </ToolbarSlot>
      </ToolbarItem>
      <ToolbarSeparator />
      <ToolbarGroup aria-label="Text style">
        <ToolbarToggle aria-label="Bold" defaultPressed>
          <ToolbarSlot>
            <Bold />
          </ToolbarSlot>
        </ToolbarToggle>
        <ToolbarToggle aria-label="Italic">
          <ToolbarSlot>
            <Italic />
          </ToolbarSlot>
        </ToolbarToggle>
        <ToolbarToggle aria-label="Underline">
          <ToolbarSlot>
            <Underline />
          </ToolbarSlot>
        </ToolbarToggle>
      </ToolbarGroup>
      <ToolbarSeparator />
      <ToolbarRadioGroup aria-label="Alignment" defaultValue="start">
        <ToolbarRadio value="start" aria-label="Align left">
          <ToolbarSlot>
            <AlignLeft />
          </ToolbarSlot>
        </ToolbarRadio>
        <ToolbarRadio value="center" aria-label="Align center">
          <ToolbarSlot>
            <AlignCenter />
          </ToolbarSlot>
        </ToolbarRadio>
        <ToolbarRadio value="end" aria-label="Align right">
          <ToolbarSlot>
            <AlignRight />
          </ToolbarSlot>
        </ToolbarRadio>
      </ToolbarRadioGroup>
    </Toolbar>
  );
}

function CanvasTools(props: ToolbarProps) {
  return (
    <FloatingFrame $p={1}>
      <Toolbar {...props}>
        <ToolbarRadioGroup aria-label="Tool" defaultValue="move">
          <ToolbarRadio value="move" aria-label="Move">
            <ToolbarSlot>
              <MousePointer2 />
            </ToolbarSlot>
          </ToolbarRadio>
          <ToolbarRadio value="hand" aria-label="Hand">
            <ToolbarSlot>
              <Hand />
            </ToolbarSlot>
          </ToolbarRadio>
        </ToolbarRadioGroup>
        <ToolbarSeparator />
        <ToolbarItem aria-label="Zoom in">
          <ToolbarSlot>
            <Plus />
          </ToolbarSlot>
        </ToolbarItem>
        <ToolbarItem aria-label="Zoom out">
          <ToolbarSlot>
            <Minus />
          </ToolbarSlot>
        </ToolbarItem>
      </Toolbar>
    </FloatingFrame>
  );
}

export default function ToolbarExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Sizes"
        description="$size sets the size of the items. Each side of a separator has the space between two icons in a group, at every size. Bold is pressed and Align left is checked, so both have the inverted surface. Redo is disabled, and it stays in the arrow key order."
        code={`
          <Toolbar aria-label="Formatting" $size="sm">
            <ToolbarItem aria-label="Undo" />
            <ToolbarSeparator />
            <ToolbarGroup aria-label="Text style">
              <ToolbarToggle aria-label="Bold" defaultPressed />
            </ToolbarGroup>
            <ToolbarSeparator />
            <ToolbarRadioGroup aria-label="Alignment" defaultValue="start">
              <ToolbarRadio value="start" aria-label="Align left" />
            </ToolbarRadioGroup>
          </Toolbar>
        `}
        wide
        stretch
      >
        {sizes.map((size) => (
          <FormattingToolbar
            key={size}
            aria-label={`Formatting ${size}`}
            $size={size}
          />
        ))}
      </Example>
      <Example
        title="Surfaces"
        description="The toolbar is flush by default. $border draws an outline, $layer with $darken draws a tray, and a FloatingFrame around a flush toolbar floats over the page. With a border or a layer, the toolbar pads its items."
        code={`
          <Toolbar aria-label="Formatting" />
          <Toolbar aria-label="Formatting" $border />
          <Toolbar aria-label="Formatting" $layer $darken={0.5} />
          <FloatingFrame $p={1}>
            <Toolbar aria-label="Formatting" />
          </FloatingFrame>
        `}
        wide
        stretch
      >
        <FormattingToolbar aria-label="Flush" />
        <FormattingToolbar aria-label="Outline" $border className="w-fit" />
        <FormattingToolbar
          aria-label="Tray"
          $layer
          $darken={0.5}
          className="w-fit"
        />
        <FloatingFrame $p={1} className="w-fit">
          <FormattingToolbar aria-label="Floating" />
        </FloatingFrame>
      </Example>
      <Example
        title="Vertical"
        description="With orientation vertical, the items stack, the Up and Down arrow keys move between them, and a separator is a short horizontal line with the same space above and below it. A ToolbarProvider with the vertical orientation does the same without the prop."
        code={`
          <FloatingFrame $p={1}>
            <Toolbar aria-label="Canvas" orientation="vertical">
              <ToolbarRadioGroup aria-label="Tool" defaultValue="move" />
              <ToolbarSeparator />
              <ToolbarItem aria-label="Zoom in" />
            </Toolbar>
          </FloatingFrame>
        `}
      >
        {sizes.map((size) => (
          <CanvasTools
            key={size}
            aria-label={`Canvas ${size}`}
            orientation="vertical"
            $size={size}
          />
        ))}
        <ak.ToolbarProvider orientation="vertical">
          <CanvasTools aria-label="Canvas from a provider" />
        </ak.ToolbarProvider>
      </Example>
      <Example
        title="On looks"
        description="A pressed item is inverted by default. A $selectedLayer color, such as brand, paints it with that color instead, and $selectedInvert={false} with $selectedOffset keeps a quieter look."
        code={`
          <Toolbar aria-label="On looks">
            <ToolbarToggle defaultPressed>Inverted</ToolbarToggle>
            <ToolbarToggle defaultPressed $selectedLayer="brand">
              Brand
            </ToolbarToggle>
            <ToolbarToggle
              defaultPressed
              $selectedInvert={false}
              $selectedOffset={2}
            >
              Offset
            </ToolbarToggle>
          </Toolbar>
        `}
      >
        <Toolbar aria-label="On looks">
          <ToolbarToggle defaultPressed>
            <ToolbarLabel>Inverted</ToolbarLabel>
          </ToolbarToggle>
          <ToolbarToggle defaultPressed $selectedLayer="brand">
            <ToolbarLabel>Brand</ToolbarLabel>
          </ToolbarToggle>
          <ToolbarToggle
            defaultPressed
            $selectedInvert={false}
            $selectedOffset={2}
          >
            <ToolbarLabel>Offset</ToolbarLabel>
          </ToolbarToggle>
        </Toolbar>
      </Example>
    </ExampleGrid>
  );
}
