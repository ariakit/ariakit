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
import { useTagStore } from "@ariakit/react-components/tag/tag-store";
import {
  ComboboxInput,
  ComboboxItem,
} from "@ariakit/ui/components/combobox.ariakit.react";
import {
  Tag as TagItem,
  TagControl,
  TagInput,
  TagLabel,
  TagList,
  TagProvider,
} from "@ariakit/ui/components/tag.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { useRef, useState } from "react";
import { Drawing, DrawingBox } from "../drawing.react.tsx";
import { Guide, Lines, Outline, Tag } from "../marks.react.tsx";
import { getBox, getRadius, useMeasure } from "../measure.ts";
import { Parts } from "../parts.react.tsx";
import type { PartItem } from "../parts.react.tsx";
import { Stage } from "../stage.react.tsx";

type Part = "input" | "option" | "tag" | "remove";

const people = ["Maya", "Omar", "Lina", "Tom"];

// The mark of the focus is on the input and on the tag. The other two parts
// have a mark of their own.
const parts: PartItem<Part>[] = [
  {
    id: "input",
    name: "Input",
    tone: "guide",
    text: "Has the focus from the first letter to the last, so you can type at any time, also after you moved through the options.",
  },
  {
    id: "option",
    name: "Option",
    text: "Doesn’t take the focus. The input points at it with aria-activedescendant, and screen readers read it from there.",
  },
  {
    id: "tag",
    name: "Tag",
    tone: "guide",
    text: "Takes the focus itself. Press Left at the start of the text to reach it, and Backspace to remove it. A letter goes back to the input.",
  },
  {
    id: "remove",
    name: "Remove",
    text: "Is only for a pointer. The keys remove the tag itself, so there’s no second stop for each one.",
  },
];

// Half of the space around a tag, so the mark of the focus touches neither the
// field nor the next tag.
const markGap = 2;

export default function FocusFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [part, setPart] = useState<Part>("input");
  const [values, setValues] = useState(["Maya", "Omar"]);
  const tag = useTagStore({ values, setValues });
  // The list is a part of the drawing, so it never closes.
  const combobox = ak.useComboboxStore({ tag, open: true });
  const text = ak.useStoreState(tag, "value").trim().toLowerCase();
  const options = people.filter(
    (person) => !values.includes(person) && person.toLowerCase().includes(text),
  );

  const drawing = useMeasure(stageRef, (stage) => {
    const read = (element?: Element | null) =>
      element
        ? { ...getBox(element, stage), radius: getRadius(element) }
        : null;
    const tags = Array.from(stage.querySelectorAll(".ui-tag"));
    const focusedTag = tags.find((element) =>
      element.contains(element.ownerDocument.activeElement),
    );
    const currentTag = focusedTag ?? tags.at(-1);
    return {
      control: read(stage.querySelector("[role=group]")),
      input: read(stage.querySelector("[role=combobox]")),
      option: read(stage.querySelector(".ui-combobox-item[data-active-item]")),
      tag: read(currentTag),
      remove: read(currentTag?.querySelector("svg")),
    };
  });

  const onPartChange = (part: Part) => {
    setPart(part);
    // This only marks the option. The focus stays on the button that a person
    // pressed.
    combobox.setActiveId(part === "option" ? combobox.first() : null);
  };

  const focus = part === "tag" ? drawing?.tag : drawing?.input;
  const { control, tag: tagBox, option, remove } = drawing ?? {};
  // The text of the input has more space before it than a tag.
  const focusInset = part === "tag" ? markGap : markGap * 2;
  // The line goes down from the text of the input.
  const lineX = focus ? focus.left + 12 : 0;

  const overlay = drawing && control && focus && (
    <>
      <Lines>
        <Outline
          box={{
            left: focus.left - focusInset,
            top: focus.top - markGap,
            width: focus.width + focusInset + markGap,
            height: focus.height + markGap * 2,
          }}
          radius={(tagBox?.radius ?? 4) + markGap}
        />
        {part === "option" && option && (
          <>
            <Outline box={option} tone="space" dashed radius={option.radius} />
            <Guide
              x={lineX}
              tone="space"
              from={focus.top + focus.height + markGap}
              to={option.top}
            />
          </>
        )}
        {part === "remove" && remove && (
          <Outline
            box={{
              left: remove.left - 3,
              top: remove.top - 3,
              width: remove.width + 6,
              height: remove.height + 6,
            }}
            tone="space"
            dashed
            radius={4}
          />
        )}
      </Lines>
      <Tag
        x={part === "tag" ? focus.left : focus.right}
        y={control.top - 14}
        tone="guide"
        anchor={part === "tag" ? "start" : "end"}
      >
        focus
      </Tag>
      {part === "option" && option && (
        <Tag
          x={option.right - 8}
          y={option.top + option.height / 2}
          anchor="end"
        >
          active option
        </Tag>
      )}
      {part === "remove" && remove && (
        <Tag x={remove.left - 3} y={control.top - 14} anchor="end">
          no focus
        </Tag>
      )}
    </>
  );

  return (
    <Drawing label="Where the focus is in a combobox with tags">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          <div
            className="flex justify-center px-10 pt-12 pb-10"
            onFocus={(event) => {
              const isTag = event.target.closest(".ui-tag");
              setPart((part) => {
                if (isTag) return "tag";
                return part === "option" ? part : "input";
              });
            }}
          >
            <TagProvider store={tag}>
              <ak.ComboboxProvider store={combobox}>
                <div className="grid w-80 max-w-full gap-2">
                  <TagLabel className="sr-only">People</TagLabel>
                  <TagControl $focus={false}>
                    <TagList>
                      {values.map((value) => (
                        <TagItem key={value} value={value} />
                      ))}
                    </TagList>
                    <ComboboxInput
                      placeholder="Add people"
                      onKeyDown={(event) => {
                        if (
                          event.key === "ArrowDown" ||
                          event.key === "ArrowUp"
                        ) {
                          setPart("option");
                        }
                      }}
                      render={<TagInput />}
                    />
                  </TagControl>
                  <ak.ComboboxList
                    alwaysVisible
                    aria-label="Suggestions"
                    // The list needs a place for its options when none is left.
                    // The styles of a popup show it only while it is open, and
                    // they put it over the marks.
                    data-open=""
                    {...comboboxPopover.jsx({ className: "z-auto min-h-28" })}
                  >
                    {options.map((option) => (
                      <ComboboxItem
                        key={option}
                        value={option}
                        onMouseEnter={() => setPart("option")}
                      />
                    ))}
                  </ak.ComboboxList>
                </div>
              </ak.ComboboxProvider>
            </TagProvider>
          </div>
        </Stage>
      </DrawingBox>
      <Parts label="Parts" parts={parts} value={part} onChange={onPartChange} />
    </Drawing>
  );
}
