/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { hover } from "@ariakit/ui/styles/hover";
import { layer } from "@ariakit/ui/styles/layer";
import { selected } from "@ariakit/ui/styles/selected";
import { cv, cx } from "clava";
import { CrosshairBox } from "#app/components/crosshair.react.tsx";
import { backgrounds, borders } from "./marks.react.tsx";
import type { Tone } from "./marks.react.tsx";

export interface PartItem<T extends string> {
  id: T;
  name: string;
  value?: string;
  /**
   * The color of the mark that shows the part on the stage, which the dot takes
   * too. Most parts have a mark in `space`, so it is the default.
   */
  tone?: Tone;
  text: string;
}

export interface PartsProps<T extends string> {
  label: string;
  parts: PartItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

const partButton = cv({
  extend: [layer, hover, selected],
  class:
    "grid size-full cursor-pointer content-start gap-1 p-4 text-start text-sm -outline-offset-2 outline-brand focus-visible:outline-2",
  defaultVariants: {
    $layer: "canvas",
    // Half of the selected offset, so a box under the pointer doesn't look like
    // the selected one.
    $hoverOffset: 0.5,
    $selectedOffset: 1,
  },
});

/** The parts of a drawing with what each one is for. One shows on the stage. */
export function Parts<T extends string>({
  label,
  parts,
  value,
  onChange,
}: PartsProps<T>) {
  return (
    <div
      role="group"
      aria-label={label}
      // The parts share the lines between them.
      className="grid gap-px sm:grid-cols-2"
    >
      {parts.map(({ tone = "space", ...part }) => (
        <CrosshairBox key={part.id}>
          <button
            type="button"
            aria-pressed={part.id === value}
            onClick={() => onChange(part.id)}
            {...partButton.jsx()}
          >
            <span className="flex items-center gap-2 font-medium">
              <span
                aria-hidden
                className={cx(
                  // Forced colors don't change the marks on the stage, so the
                  // dot keeps its color too.
                  "size-2 rounded-full border forced-color-adjust-none",
                  borders[tone],
                  part.id === value && backgrounds[tone],
                )}
              />
              <span className="flex-1">{part.name}</span>
              {part.value && (
                <span className="ak-ink-70 font-mono text-xs font-normal tabular-nums">
                  {part.value}
                </span>
              )}
            </span>
            <span className="ak-ink-80 text-pretty">{part.text}</span>
          </button>
        </CrosshairBox>
      ))}
    </div>
  );
}
