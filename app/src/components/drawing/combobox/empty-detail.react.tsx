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
  ComboboxEmpty,
  ComboboxInput,
  ComboboxItem,
  ComboboxLabel,
  ComboboxList,
  ComboboxProvider,
} from "@ariakit/ui/components/combobox.ariakit.react";
import { comboboxPopover } from "@ariakit/ui/styles/combobox";
import { useState } from "react";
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
        <ComboboxInput />
        {/* Keeps room for the matches, so the page below stays in place. */}
        <div className="h-32">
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
              <ComboboxEmpty aria-hidden>No languages found</ComboboxEmpty>
            )}
          </div>
        </div>
        {message && (
          <div role="status" className="sr-only">
            {empty && "No languages found"}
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
        text: "Say that nothing matches. People know that they can try another text.",
        children: <Languages message />,
      }}
      dont={{
        text: "Leave the popup empty. It looks broken, or as if it still loads.",
        children: <Languages />,
      }}
    />
  );
}
