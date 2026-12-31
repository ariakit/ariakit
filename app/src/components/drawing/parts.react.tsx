/**
 * @license
 * Copyright 2025-present Ariakit FZ-LLC. All Rights Reserved.
 *
 * This software is proprietary. See the license.md file in the root of this
 * package for licensing terms.
 *
 * SPDX-License-Identifier: UNLICENSED
 */
import { cx } from "clava";

export interface PartItem<T extends string> {
  id: T;
  name: string;
  value?: string;
  text: string;
}

export interface PartsProps<T extends string> {
  label: string;
  parts: PartItem<T>[];
  value: T;
  onChange: (value: T) => void;
}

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
      className="grid gap-px overflow-clip rounded-xl border border-(--ak-edge) bg-(--ak-edge) bg-clip-padding sm:grid-cols-2"
    >
      {parts.map((part) => (
        <button
          key={part.id}
          type="button"
          aria-pressed={part.id === value}
          onClick={() => onChange(part.id)}
          className="ak-layer ak-layer-canvas ak-layer-hover-2 grid cursor-pointer content-start gap-1 p-4 text-start text-sm -outline-offset-2 outline-brand focus-visible:outline-2"
        >
          <span className="flex items-center gap-2 font-medium">
            <span
              aria-hidden
              className={cx(
                "size-2 rounded-full border",
                part.id === value
                  ? "border-secondary bg-secondary"
                  : "border-current opacity-40",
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
      ))}
    </div>
  );
}
