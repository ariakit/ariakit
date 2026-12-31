import { getWindow, invariant, isTouchDevice, toArray } from "@ariakit/utils";
import { createSignal, onCleanup, onSettled } from "solid-js";
import type { TagStore } from "./tag-store.ts";

type Delimiter = string | RegExp;
type TagInputDelimiter = Delimiter | null | Delimiter[];

const DEFAULT_DELIMITER: Delimiter[] = ["\n", ";", ",", /\s/];

interface DelimiterMatch {
  index?: number;
  length: number;
}

export function getDelimiters(
  delimiter: TagInputDelimiter | undefined,
  defaultDelimiter: TagInputDelimiter | undefined = DEFAULT_DELIMITER,
) {
  const finalDelimiter = delimiter === undefined ? defaultDelimiter : delimiter;
  if (!finalDelimiter) return [];
  return toArray(finalDelimiter);
}

export function splitValueByDelimiter(value: string, delimiters: Delimiter[]) {
  for (const delimiter of delimiters) {
    let match = matchDelimiter(value, delimiter);
    // Remove delimiter from the start of the string. Ignore zero-length matches
    // so patterns like /x*/ don't loop forever.
    while (match?.index === 0 && match.length > 0) {
      value = value.slice(match.length);
      match = matchDelimiter(value, delimiter);
    }
    if (!match) continue;

    return value.split(delimiter);
  }

  return [];
}

function matchDelimiter(
  value: string,
  delimiter: Delimiter,
): DelimiterMatch | null {
  if (typeof delimiter === "string") {
    // String delimiters are split literally, so they must be matched literally
    // instead of being compiled as regular expressions.
    const index = value.indexOf(delimiter);
    if (index === -1) return null;
    return { index, length: delimiter.length };
  }

  const match = value.match(delimiter);
  if (!match) return null;
  return { index: match.index, length: match[0].length };
}

export function useTouchDevice() {
  const [touch, setTouch] = createSignal(false);

  onSettled(() => {
    setTouch(isTouchDevice());
  });

  return touch;
}

export function useTagSource(
  props: { store?: TagStore },
  context: TagStore | undefined,
  component: string,
) {
  return () => {
    const store = props.store ?? context;
    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        `${component} must receive a \`store\` prop or be wrapped in a TagProvider component.`,
    );

    return store;
  };
}

// A custom render can change the ID without replacing the registered node.
export function useElementId(element: () => HTMLElement | null) {
  const [id, setId] = createSignal(() => {
    const node = element();
    if (!node) return;

    const observer = new (getWindow(node).MutationObserver)(() =>
      setId(node.id),
    );
    observer.observe(node, { attributeFilter: ["id"] });
    onCleanup(() => observer.disconnect());

    return node.id;
  });

  return id;
}
