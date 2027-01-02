/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { Button } from "@ariakit/ui/components/button.ariakit.react";
import {
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { Frame } from "@ariakit/ui/components/frame.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { IconZoomCancel } from "@tabler/icons-react";
import { useRef, useState } from "react";
import { DoDontDrawing } from "../do-dont.react.tsx";

const languages = [
  "Danish",
  "Dutch",
  "Greek",
  "Italian",
  "Korean",
  "Polish",
  "Swedish",
  "Turkish",
];

interface LanguagesProps {
  /** Whether the popup has a message when nothing matches. */
  message?: boolean;
}

function Languages({ message }: LanguagesProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("Latin");
  const matches = languages.filter((language) =>
    language.toLowerCase().includes(text.trim().toLowerCase()),
  );
  const empty = !matches.length;
  return (
    // The list is a part of the drawing, so it never closes.
    <ComboboxProvider open inputValue={text} setInputValue={setText}>
      <div className="grid w-64 max-w-full grid-cols-1 gap-2 text-sm">
        <ComboboxLabel>Subtitles</ComboboxLabel>
        <ComboboxInput ref={inputRef} />
        {/* Keeps room for the matches, so the page below stays in place. */}
        <div className="h-48">
          {/* The styles of a popup show it only while it is open, put it over
              the page, and keep the page from scrolling. */}
          <div
            data-open=""
            {...comboboxPopover.jsx({
              className: "z-auto max-h-full overscroll-auto",
            })}
          >
            <ComboboxList alwaysVisible className="overscroll-auto">
              {matches.map((language) => (
                <ComboboxItem key={language} value={language} />
              ))}
            </ComboboxList>
            {message && empty && (
              <ComboboxEmpty $p={4}>
                <div className="grid justify-items-center gap-3 text-center">
                  <Frame
                    aria-hidden
                    $layer
                    $lightnessOffset
                    $rounded="full"
                    $p={2.5}
                  >
                    <IconZoomCancel className="ak-ink-70 size-5" />
                  </Frame>
                  <div aria-hidden className="grid w-full gap-0.5">
                    <p className="truncate font-medium">
                      No results for “{text.trim()}”
                    </p>
                    <p className="ak-ink-70 text-pretty">
                      Subtitles come in {languages.length} languages.
                    </p>
                  </div>
                  <Button
                    $lightnessPush
                    onClick={() => {
                      setText("");
                      inputRef.current?.focus();
                    }}
                  >
                    Show all languages
                  </Button>
                </div>
              </ComboboxEmpty>
            )}
          </div>
        </div>
        {message && (
          <div role="status" className="sr-only">
            {empty &&
              `No results for “${text.trim()}”. Subtitles come in ${languages.length} languages.`}
          </div>
        )}
      </div>
    </ComboboxProvider>
  );
}

export default function ComboboxEmptyDetail() {
  return (
    <DoDontDrawing
      label="A combobox that says that nothing matches, and one with an empty popup"
      do={{
        text: "Say that nothing matches, and offer a way on. People know what to do next.",
        children: <Languages message />,
      }}
      dont={{
        text: "Leave the popup empty. It looks broken, or as if it still loads.",
        children: <Languages />,
      }}
    />
  );
}
