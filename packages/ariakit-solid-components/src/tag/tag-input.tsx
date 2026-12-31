import { useStoreState } from "@ariakit/solid-store";
import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Props } from "@ariakit/solid-utils";
import {
  getInputType,
  getTextboxSelection,
  isFalsyBooleanCallback,
  setSelectionRange,
  UndoManager,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import { createRenderEffect, createSignal, merge, omit } from "solid-js";
import { useCompositeItem } from "../composite/composite-item.tsx";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useTagContext } from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { getDelimiters, splitValueByDelimiter, useTagSource } from "./utils.ts";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];
type PasteHandler = JSX.EventHandler<HTMLType, ClipboardEvent>;
type InputHandler = JSX.InputEventHandler<HTMLType, InputEvent>;
type KeyHandler = JSX.EventHandler<HTMLType, KeyboardEvent>;

// Inputs share UndoManager, and separate stores can have the same ID.
let nextUndoGroup = 0;

function trimValues(values: string[]) {
  return values.map((value) => value.trim()).filter(Boolean);
}

export function useTagInput<T extends ValidComponent = TagName>(
  props?: TagInputProps<T>,
): Props<T>;
export function useTagInput(props: TagInputProps = {}) {
  const source = useTagSource(props, useTagContext(), "TagInput");
  const draft = useStoreState(source, "value");
  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);

  createRenderEffect(
    () => ({ store: source(), node: element() }),
    ({ store, node }) => {
      if (!node) return;
      store.setInputElement(node);
      return () => store.setInputElement(null);
    },
  );

  const onPaste: PasteHandler = (event) => {
    callEvent(props.onPaste, event);
    if (event.defaultPrevented) return;
    if (!event.clipboardData) return;

    const text = event.clipboardData.getData("text");
    const delimiters = getDelimiters(props.delimiter);
    const values = trimValues(splitValueByDelimiter(text.trim(), delimiters));
    const withValues = Object.assign(event, { values });
    if (isFalsyBooleanCallback(props.addValueOnPaste, withValues)) return;
    if (!values.length) return;

    event.preventDefault();
    const store = source();
    for (const tag of values) {
      store.addValue(tag);
    }
  };

  let undoGroup: { store: TagStore; id: number } | undefined;

  const onInput: InputHandler = (event) => {
    callEvent(props.onInput, event);
    if (event.defaultPrevented) return;

    const store = source();
    const { value: prevValue } = store.getState();
    const inputType = getInputType(event);

    const getUndoGroup = () => {
      if (inputType === undefined) {
        // Keep inserting a whole tag into an empty input separate from
        // committing it, even when the browser supplies a plain Event.
        if (!prevValue) {
          return `tag:${nextUndoGroup++}`;
        }
        return;
      }
      if (undoGroup?.store.getState !== store.getState) {
        undoGroup = { store, id: nextUndoGroup++ };
      }

      return `tag:${undoGroup.id}:${inputType}`;
    };

    const { currentTarget } = event;
    const { start, end } = getTextboxSelection(currentTarget);
    const { value } = currentTarget;
    if (!isFalsyBooleanCallback(props.setValueOnChange, event)) {
      void UndoManager.execute(() => {
        store.setValue(value);
        if (value === prevValue) return;
        return () => store.setValue(prevValue);
      }, getUndoGroup());
    }
    if (event.isComposing) return;

    // A controlled draft or inline completion may stay the same even though the
    // browser changed the DOM value. Reconcile after Solid processes the edit,
    // leaving the combobox free to select its completed suffix.
    queueMicrotask(() => {
      if (!currentTarget.isConnected) return;
      if (source() !== store) return;

      const expected = props.value ?? store.getState().value;
      if (typeof expected === "string" && currentTarget.value !== expected) {
        currentTarget.value = expected;
      }
      if (currentTarget.value === value) {
        setSelectionRange(currentTarget, start, end);
      }
    });

    if (start !== end) return;
    if (start !== value.length) return;

    // Only commit complete segments at a trailing caret.
    const parts = splitValueByDelimiter(value, getDelimiters(props.delimiter));
    const trailingValue = parts.pop() || "";
    const values = trimValues(parts);
    const withValues = Object.assign(event, { values });
    if (!values.length) return;
    if (isFalsyBooleanCallback(props.addValueOnChange, withValues)) return;

    event.preventDefault();
    const inputValue = store.getState().value;
    for (const tag of values) {
      store.addValue(tag);
    }

    if (
      trailingValue === inputValue &&
      trailingValue === store.getState().value
    )
      return;

    // A setValues callback can clear the draft. Restore the pre-delimiter draft
    // unless it was empty or is still present in the input.
    const undoValue =
      !prevValue || trailingValue === prevValue ? inputValue : prevValue;

    // Start a new typing group even if the tag was a duplicate.
    undoGroup = undefined;
    void UndoManager.execute(() => {
      store.setValue(trailingValue);
      return () => store.setValue(undoValue);
    }, getUndoGroup());
  };

  const onKeyDown: KeyHandler = (event) => {
    callEvent(props.onKeyDown, event);
    if (event.defaultPrevented) return;
    if (event.key !== "Backspace") return;
    if (isFalsyBooleanCallback(props.removeOnBackspace, event)) return;

    const { start, end } = getTextboxSelection(event.currentTarget);
    if (start !== 0) return;
    if (end !== 0) return;
    source().setValues((values) =>
      values.length ? values.slice(0, -1) : values,
    );
  };

  const rest = omit(
    props,
    "delimiter",
    "addValueOnPaste",
    "addValueOnChange",
    "setValueOnChange",
    "removeOnBackspace",
  );

  return useCompositeItem<TagName>(
    merge(rest, {
      // CompositeItem inherits Command’s button default. Keep a native text
      // field.
      get type() {
        return props.type ?? "text";
      },
      get store() {
        return source();
      },
      get tabbable() {
        return props.tabbable ?? true;
      },
      get value() {
        return props.value ?? draft();
      },
      get ref() {
        return ref();
      },
      onPaste,
      onInput,
      onKeyDown,
    }),
  );
}

/** Edits the draft and adds delimited tags from keyboard or clipboard input. */
export function TagInput<T extends ValidComponent = TagName>(
  props: TagInputProps<T>,
) {
  return createInstance(TagName, useTagInput(props as TagInputProps));
}

export interface TagInputOptions<
  T extends ValidComponent = TagName,
> extends CompositeItemOptions<T> {
  store?: TagStore;
  /** First matching delimiter wins. Use null to disable splitting. */
  delimiter?: string | RegExp | null | (string | RegExp)[];
  /** Add the parsed values on paste. Defaults to true. */
  addValueOnPaste?: BooleanOrCallback<
    Parameters<PasteHandler>[0] & { values: string[] }
  >;
  /** Add complete values on input. Defaults to true. */
  addValueOnChange?: BooleanOrCallback<
    Parameters<InputHandler>[0] & { values: string[] }
  >;
  /** Write edits to the input draft. Defaults to true. */
  setValueOnChange?: BooleanOrCallback<Parameters<InputHandler>[0]>;
  /** Remove the last tag at a leading caret. Defaults to true. */
  removeOnBackspace?: BooleanOrCallback<Parameters<KeyHandler>[0]>;
  /** Defaults to true. */
  tabbable?: CompositeItemOptions<T>["tabbable"];
}

export type TagInputProps<T extends ValidComponent = TagName> = Props<
  T,
  TagInputOptions<T>
>;
