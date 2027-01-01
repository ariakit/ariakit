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
  ComboboxItem,
  ComboboxItemLabel,
  ComboboxItemSlot,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { InputGroup } from "@ariakit/ui/components/input.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { matchSorter } from "match-sorter";
import { useRef, useState } from "react";
import { Choice, Range } from "../controls.react.tsx";
import { Drawing, DrawingBox, DrawingControls } from "../drawing.react.tsx";
import { Lines, Span, Tag } from "../marks.react.tsx";
import { getBox, useMeasure } from "../measure.ts";
import { Stage } from "../stage.react.tsx";

const airports = [
  { city: "Tokyo", code: "HND" },
  { city: "Toronto", code: "YYZ" },
  { city: "Porto", code: "OPO" },
  { city: "Helsinki", code: "HEL" },
];

type Word = "Tokyo" | "HND";

const words: { value: Word; label: string }[] = [
  { value: "Tokyo", label: "Type a city" },
  { value: "HND", label: "Type a code" },
];

/**
 * Returns the letters that a combobox with `autoComplete="both"` adds after a
 * text. It only completes an option that starts with the text.
 */
function getCompletion(text: string, option: string) {
  if (!option.toLowerCase().startsWith(text.toLowerCase())) return "";
  return option.slice(text.length);
}

export default function CompletionFigure() {
  const stageRef = useRef<HTMLDivElement>(null);
  const [word, setWord] = useState<Word>("Tokyo");
  const [length, setLength] = useState(2);

  const typed = word.slice(0, length);
  const matches = matchSorter(airports, typed, {
    keys: ["city", "code"],
    baseSort: (a, b) => a.index - b.index,
  });
  const active = matches[0]?.city ?? "";
  const completed = getCompletion(typed, active);

  const drawing = useMeasure(stageRef, (stage) => {
    const typed = stage.querySelector("[data-typed]");
    const completed = stage.querySelector("[data-completed]");
    if (!typed) return null;
    return {
      typed: getBox(typed, stage),
      completed: completed ? getBox(completed, stage) : null,
    };
  });

  const getStatus = () => {
    if (completed) {
      return `You typed “${typed}”. The rest of “${active}” is selected, so your next letter replaces it, and Enter takes it.`;
    }
    if (typed === active) {
      return `The whole name is there, so there’s nothing left to complete.`;
    }
    return `“${active}” doesn’t start with “${typed}”, so your text stays as it is. It’s still the active option, and Enter takes it.`;
  };

  const overlay = drawing && (
    <>
      <Lines>
        <Span
          tone="guide"
          from={drawing.typed.left}
          to={drawing.typed.right}
          at={drawing.typed.top - 28}
        />
        {drawing.completed && (
          <Span
            from={drawing.completed.left}
            to={drawing.completed.right}
            at={drawing.typed.bottom + 28}
          />
        )}
      </Lines>
      <Tag
        x={drawing.typed.right + 8}
        y={drawing.typed.top - 28}
        tone="guide"
        anchor="start"
      >
        typed
      </Tag>
      {drawing.completed && (
        <Tag
          x={drawing.completed.right + 8}
          y={drawing.typed.bottom + 28}
          anchor="start"
        >
          completed
        </Tag>
      )}
    </>
  );

  return (
    <Drawing label="What a person types and what the combobox completes">
      <DrawingBox>
        <Stage ref={stageRef} overlay={overlay}>
          {/* An input shows a selection only while it has the focus, so this is
              a picture of one. The controls below type in it, and the status
              tells the result. */}
          <div
            aria-hidden
            inert
            className="flex justify-center px-6 pt-14 pb-10"
          >
            <div className="grid w-80 max-w-full gap-8">
              <InputGroup className="text-3xl">
                <span className="whitespace-pre">
                  <span data-typed>{typed}</span>
                  {completed && (
                    <span data-completed className="bg-brand/30">
                      {completed}
                    </span>
                  )}
                </span>
              </InputGroup>
              <ak.ComboboxProvider>
                <ak.ComboboxList
                  alwaysVisible
                  // The styles of a popup show it only while it is open, and
                  // they put it over the marks.
                  data-open=""
                  {...comboboxPopover.jsx({ className: "z-auto h-32" })}
                >
                  {matches.map((airport) => (
                    <ComboboxItem
                      key={airport.code}
                      value={airport.city}
                      $highlighted={airport.city === active}
                    >
                      <ComboboxItemLabel $grow>
                        {airport.city}
                      </ComboboxItemLabel>
                      <ComboboxItemSlot $kind="text" $ink={60}>
                        {airport.code}
                      </ComboboxItemSlot>
                    </ComboboxItem>
                  ))}
                </ak.ComboboxList>
              </ak.ComboboxProvider>
            </div>
          </div>
        </Stage>
      </DrawingBox>
      <DrawingControls className="items-end sm:grid-cols-[auto_minmax(0,1fr)]">
        <Choice
          label="What to type"
          value={word}
          options={words}
          onChange={(word) => {
            setWord(word);
            setLength(Math.min(length, word.length));
          }}
        />
        <Range
          label="Letters typed"
          min={1}
          max={word.length}
          value={length}
          onChange={setLength}
        />
        <p
          role="status"
          className="ak-ink-80 min-h-[2lh] text-sm sm:col-span-full"
        >
          {getStatus()}
        </p>
      </DrawingControls>
    </Drawing>
  );
}
