import { useStoreState } from "@ariakit/solid-store";
import { createInstance } from "@ariakit/solid-utils";
import type { Props, Options } from "@ariakit/solid-utils";
import { toArray, normalizeString } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { merge, omit, useContext } from "solid-js";
import {
  ComboboxItemValueContext,
  useComboboxScopedContext,
} from "./combobox-context.tsx";
import type { ComboboxStore } from "./combobox-store.ts";
const TagName = "span";
type TagName = typeof TagName;
function normalizeValue(value: string) {
  return normalizeString(value).toLowerCase();
}

function getOffsets(string: string, values: Iterable<string>) {
  const offsets = [] as Array<[number, number]>;
  for (const value of values) {
    // An empty value makes indexOf keep returning the end of the string.
    if (!value) continue;
    let pos = 0;
    const length = value.length;
    let index = string.indexOf(value, pos);
    while (index !== -1) {
      offsets.push([index, length]);
      pos = index + 1;
      index = string.indexOf(value, pos);
    }
  }

  return offsets;
}

function mergeOverlappingOffsets(offsets: Array<[number, number]>) {
  offsets.sort(([a], [b]) => a - b);

  const merged: Array<[number, number]> = [];

  for (const [offset, length] of offsets) {
    const last = merged[merged.length - 1];
    // Adjacent matches should remain separate so repeated matches keep
    // rendering as individual spans.
    if (last && offset < last[0] + last[1]) {
      last[1] = Math.max(last[1], offset + length - last[0]);
    } else {
      merged.push([offset, length]);
    }
  }

  return merged;
}

function getNormalizedIndexes(itemValue: string) {
  // Map normalized offsets to original code-point boundaries. Starts round
  // forward and ends backward so partial characters and combining marks are
  // never split.
  const starts: number[] = [];
  const ends: number[] = [];
  let index = 0;
  for (const char of itemValue) {
    const normalizedLength = normalizeValue(char).length;
    for (let i = 0; i < normalizedLength; i += 1) {
      // Positions inside a character are filled in the backward pass below.
      starts.push(i === 0 ? index : -1);
      ends.push(index);
    }
    index += char.length;
  }
  starts.push(itemValue.length);
  ends.push(itemValue.length);

  // Round positions inside a character up to the start of the next character
  // that produced normalized entries, skipping characters removed by
  // normalization so a highlight never begins at a detached combining mark.
  let nextBoundary = itemValue.length;
  for (let i = starts.length - 1; i >= 0; i -= 1) {
    const start = starts[i];
    if (start == null) continue;
    if (start === -1) {
      starts[i] = nextBoundary;
    } else {
      nextBoundary = start;
    }
  }

  return { starts, ends };
}

function toOriginalOffsets(
  itemValue: string,
  normalizedOffsets: Array<[number, number]>,
) {
  if (!normalizedOffsets.length) {
    return normalizedOffsets;
  }

  const { starts, ends } = getNormalizedIndexes(itemValue);
  const offsets: Array<[number, number]> = [];
  for (const [normalizedOffset, normalizedLength] of normalizedOffsets) {
    const start = starts[normalizedOffset];
    const end = ends[normalizedOffset + normalizedLength];
    if (start == null) continue;
    if (end == null) continue;

    // Matches confined to a fragment of a single character (for example, part
    // of a decomposed Hangul syllable while composing with an IME) collapse to
    // an empty range and produce no highlight.
    if (end <= start) continue;
    offsets.push([start, end - start]);
  }

  return offsets;
}

function splitValue(itemValue?: string | null, userValue?: string | string[]) {
  if (!itemValue) {
    return itemValue;
  }
  if (!userValue) {
    return itemValue;
  }

  const userValues = toArray(userValue).map(normalizeValue);
  const parts: JSX.Element[] = [];

  const span = (value: string, autocomplete = false) => (
    <span
      data-autocomplete-value={autocomplete ? "" : undefined}
      data-user-value={autocomplete ? undefined : ""}
    >
      {value}
    </span>
  );

  // Offsets are computed in normalized space so matching stays
  // diacritic-insensitive, but the parts are sliced from the original string.
  // Translate the offsets to original character boundaries before slicing, as
  // normalization may change the string length for values such as Hangul, kana,
  // and decomposed (NFD) strings.
  const offsets = toOriginalOffsets(
    itemValue,
    mergeOverlappingOffsets(
      getOffsets(normalizeValue(itemValue), new Set(userValues)),
    ),
  );

  const firstEntry = offsets[0];

  if (!firstEntry) {
    parts.push(span(itemValue, true));
    return parts;
  }

  const [firstOffset] = firstEntry;

  const values = [
    itemValue.slice(0, firstOffset),
    ...offsets.flatMap(([offset, length], i) => {
      const value = itemValue.slice(offset, offset + length);
      const nextOffset = offsets[i + 1]?.[0];
      const nextValue = itemValue.slice(offset + length, nextOffset);
      return [value, nextValue];
    }),
  ];

  values.forEach((value, i) => {
    if (!value) return;
    parts.push(span(value, i % 2 === 0));
  });

  return parts;
}

/**
 * Returns props to create a `ComboboxItemValue` component that displays a value
 * element inside a combobox item. The value will be split into span elements
 * and returned as the children prop. The portions of the value that correspond
 * to the store value will have a `data-user-value` attribute. The other
 * portions will have a `data-autocomplete-value` attribute.
 * @see https://ariakit.com/components/combobox
 * @example
 * ```jsx
 * const store = createComboboxStore({ inputValue: "p" });
 * const props = useComboboxItemValue({ store, value: "Apple" });
 * <Role {...props} />
 * // This will result in the following DOM:
 * <span>
 *   <span data-autocomplete-value>A</span>
 *   <span data-user-value>p</span>
 *   <span data-user-value>p</span>
 *   <span data-autocomplete-value>le</span>
 * </span>
 * ```
 */

export function useComboboxItemValue<T extends ValidComponent = TagName>(
  props?: ComboboxItemValueProps<T>,
): Props<T>;
export function useComboboxItemValue(props: ComboboxItemValueProps = {}) {
  const context = useComboboxScopedContext();
  const value = useContext(ComboboxItemValueContext);
  const inputValue = useStoreState(() => props.store ?? context, "inputValue");

  return merge(omit(props, "store", "value", "userValue"), {
    get children() {
      return (
        props.children ??
        splitValue(props.value ?? value(), props.userValue ?? inputValue())
      );
    },
  });
}

/**
 * Highlights the matching parts of an option, preserving the original spelling.
 */
export function ComboboxItemValue<T extends ValidComponent = TagName>(
  props: ComboboxItemValueProps<T>,
) {
  return createInstance(
    TagName,
    useComboboxItemValue(props as ComboboxItemValueProps),
  );
}

export interface ComboboxItemValueOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: ComboboxStore;
  value?: string;
  userValue?: string | string[];
}
export type ComboboxItemValueProps<T extends ValidComponent = TagName> = Props<
  T,
  ComboboxItemValueOptions<T>
>;
