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
import {
  Button,
  ButtonSlot,
} from "@ariakit/ui/components/button.ariakit.react";
import {
  CheckboxField,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { FloatingFrame } from "@ariakit/ui/components/floating-frame.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { TextFrame } from "@ariakit/ui/components/text-frame.ariakit.react";
import { IconMinus, IconPlus } from "@tabler/icons-react";
import { useState } from "react";
import {
  Example,
  ExampleGrid,
} from "#app/components/ariakit-ui-example.react.tsx";
import { Pattern } from "#app/plus/ui/components/pattern.ariakit.react.tsx";

const files = [
  "Budget 2027.xlsx",
  "Launch plan.pdf",
  "Team photo.jpg",
  "Interview notes.md",
  "Logo final.svg",
  "Roadmap.key",
  "Invoice 0142.pdf",
  "Release notes.md",
];

function ActionBar() {
  const [checked, setChecked] = useState(["Launch plan.pdf", "Team photo.jpg"]);
  return (
    <Frame $border $rounded="xl" className="h-56 overflow-auto">
      <ak.CheckboxProvider value={checked} setValue={setChecked}>
        <CheckboxGroup label="Files" className="m-3">
          <CheckboxList>
            {files.map((file) => (
              <CheckboxField key={file} name="files" value={file}>
                {file}
              </CheckboxField>
            ))}
          </CheckboxList>
        </CheckboxGroup>
      </ak.CheckboxProvider>
      {checked.length > 0 && (
        <FloatingFrame
          $p={1}
          $gap
          $rounded="full"
          className="sticky bottom-3 mx-auto mb-3 flex w-fit items-center"
        >
          <TextFrame $p={1} $ink={70}>
            {checked.length} selected
          </TextFrame>
          <ak.Toolbar aria-label="Selected files" className="flex gap-1">
            <ak.ToolbarItem render={<Button />}>Archive</ak.ToolbarItem>
            <ak.ToolbarItem render={<Button />}>Delete</ak.ToolbarItem>
          </ak.Toolbar>
        </FloatingFrame>
      )}
    </Frame>
  );
}

export default function FloatingFrameExamples() {
  return (
    <ExampleGrid>
      <Example
        title="Action bar"
        description="A bar of actions for the checked files sticks to the bottom of the list, and the files scroll under it. It shows how many files are checked, and it hides when none is. It keeps its pill shape in the list frame, because a floating frame doesn't take a concentric radius from the frame around it. The toolbar inside has no surface of its own, and the buttons take a radius that is concentric with the pill."
        code={`
          <FloatingFrame
            $p={1}
            $gap
            $rounded="full"
            className="sticky bottom-3 mx-auto mb-3 flex w-fit items-center"
          >
            <TextFrame $p={1} $ink={70}>
              {checked.length} selected
            </TextFrame>
            <ak.Toolbar aria-label="Selected files" className="flex gap-1">
              <ak.ToolbarItem render={<Button />}>Archive</ak.ToolbarItem>
              <ak.ToolbarItem render={<Button />}>Delete</ak.ToolbarItem>
            </ak.Toolbar>
          </FloatingFrame>
        `}
        stretch
      >
        <ActionBar />
      </Example>
      <Example
        title="Map controls"
        description="Zoom buttons float at a corner of a map, in a vertical toolbar. The buttons take a radius that is concentric with the 2xl corners of the frame."
        code={`
          <FloatingFrame $p={1} className="absolute inset-e-3 top-3">
            <ak.Toolbar aria-label="Zoom" orientation="vertical">
              <ak.ToolbarItem render={<Button aria-label="Zoom in" />}>
                <ButtonSlot><IconPlus aria-hidden /></ButtonSlot>
              </ak.ToolbarItem>
              <ak.ToolbarItem render={<Button aria-label="Zoom out" />}>
                <ButtonSlot><IconMinus aria-hidden /></ButtonSlot>
              </ak.ToolbarItem>
            </ak.Toolbar>
          </FloatingFrame>
        `}
        stretch
      >
        <Frame
          $layer
          $border
          $rounded="2xl"
          className="relative h-56 overflow-hidden"
        >
          <Pattern $kind="graph" className="absolute inset-0" />
          <FloatingFrame $p={1} className="absolute inset-e-3 top-3">
            <ak.Toolbar
              aria-label="Zoom"
              orientation="vertical"
              className="grid gap-1"
            >
              <ak.ToolbarItem render={<Button aria-label="Zoom in" />}>
                <ButtonSlot>
                  <IconPlus aria-hidden />
                </ButtonSlot>
              </ak.ToolbarItem>
              <ak.ToolbarItem render={<Button aria-label="Zoom out" />}>
                <ButtonSlot>
                  <IconMinus aria-hidden />
                </ButtonSlot>
              </ak.ToolbarItem>
            </ak.Toolbar>
          </FloatingFrame>
        </Frame>
      </Example>
      <Example
        title="Shadow steps"
        description="$shadow sets the shadow under the frame: xl by default, md for a frame close to the page, and none for a frame that only keeps its border."
        code={`
          <FloatingFrame>Extra large</FloatingFrame>
          <FloatingFrame $shadow="md">Medium</FloatingFrame>
          <FloatingFrame $shadow="none">None</FloatingFrame>
        `}
      >
        <FloatingFrame>Extra large</FloatingFrame>
        <FloatingFrame $shadow="md">Medium</FloatingFrame>
        <FloatingFrame $shadow="none">None</FloatingFrame>
      </Example>
    </ExampleGrid>
  );
}
