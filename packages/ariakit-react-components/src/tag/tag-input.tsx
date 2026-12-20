import { useStoreState } from "@ariakit/react-store";
import {
  useBooleanEvent,
  useEvent,
  useMergeRefs,
  createElement,
  createHook,
  forwardRef,
} from "@ariakit/react-utils";
import type { Props } from "@ariakit/react-utils";
import {
  getTextboxSelection,
  setSelectionRange,
  getInputType,
  isInputEvent,
  invariant,
  UndoManager,
} from "@ariakit/utils";
import type { BooleanOrCallback } from "@ariakit/utils";
import { useRef } from "react";
import type {
  ChangeEvent,
  ClipboardEvent,
  ElementType,
  KeyboardEvent,
  SyntheticEvent,
} from "react";
import type { CompositeItemOptions } from "../composite/composite-item.tsx";
import { useCompositeItem } from "../composite/composite-item.tsx";
import { useTagContext } from "./tag-context.tsx";
import type { TagStore } from "./tag-store.ts";
import { getDelimiters, splitValueByDelimiter } from "./utils.ts";

const TagName = "input" satisfies ElementType;
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

type EventWithValues<T extends SyntheticEvent> = T & {
  values: string[];
};

// Tag inputs share UndoManager, and separate stores can have the same ID.
let nextUndoGroup = 0;

/**
 * Returns props to create a `TagInput` component.
 * @see https://ariakit.com/components/tag
 * @example
 * ```jsx
 * const props = useTagInput();
 * <Role.input {...props} />
 * ```
 */
export const useTagInput = createHook<TagName, TagInputOptions>(
  function useTagInput({
    store,
    tabbable = true,
    delimiter,
    addValueOnPaste = true,
    addValueOnChange = true,
    setValueOnChange = true,
    removeOnBackspace = true,
    ...props
  }) {
    const context = useTagContext();
    store = store || context;

    invariant(
      store,
      process.env.NODE_ENV !== "production" &&
        "TagInput must receive a `store` prop or be wrapped in a TagProvider component.",
    );

    const value = useStoreState(store, "value");

    const onPasteProp = props.onPaste;
    const addValueOnPasteProp = useBooleanEvent(addValueOnPaste);

    const onPaste = useEvent((event: ClipboardEvent<HTMLType>) => {
      onPasteProp?.(event);
      if (event.defaultPrevented) return;
      const text = event.clipboardData.getData("text");
      const delimiters = getDelimiters(delimiter);
      const values = splitValueByDelimiter(text.trim(), delimiters)
        .map((value) => value.trim())
        .filter((value) => value !== "");
      // Create a new event with the values extracted from the clipboard text so
      // that the user can use the values in the event handler.
      const eventWithValues = Object.assign(event, { values });
      if (!addValueOnPasteProp(eventWithValues)) return;
      if (!values.length) return;
      event.preventDefault();
      for (const tagValue of values) {
        store.addValue(tagValue);
      }
    });

    const onChangeProp = props.onChange;
    const setValueOnChangeProp = useBooleanEvent(setValueOnChange);
    const addValueOnChangeProp = useBooleanEvent(addValueOnChange);
    const undoGroup = useRef<{ store: TagStore; id: number } | null>(null);

    const onChange = useEvent((event: ChangeEvent<HTMLType>) => {
      onChangeProp?.(event);
      if (event.defaultPrevented) return;
      const { value: prevValue } = store.getState();
      const inputType = getInputType(event);
      const getUndoGroup = () => {
        if (inputType === undefined) {
          // A plain event can insert a whole tag into an empty input. Keep the
          // insertion separate from committing the tag.
          if (!prevValue) {
            return `tag:${nextUndoGroup++}`;
          }
          return;
        }
        if (undoGroup.current?.store.getState !== store.getState) {
          undoGroup.current = { store, id: nextUndoGroup++ };
        }
        return `tag:${undoGroup.current.id}:${inputType}`;
      };
      const currentTarget = event.currentTarget;
      const { start, end } = getTextboxSelection(currentTarget);
      const { value } = currentTarget;
      if (setValueOnChangeProp(event)) {
        void UndoManager.execute(() => {
          store.setValue(value);
          // When the value is not set synchronously, the selection range may be
          // lost.
          queueMicrotask(() => {
            setSelectionRange(currentTarget, start, end);
          });
          if (value === prevValue) return;
          return () => store.setValue(prevValue);
        }, getUndoGroup());
      }
      const nativeEvent = event.nativeEvent;
      if (isInputEvent(nativeEvent) && nativeEvent.isComposing) return;
      const isTrailingCaret = start === end && start === value.length;
      if (isTrailingCaret) {
        // At a trailing caret, commit complete delimiter-separated segments as
        // tags and leave the final segment in the input.
        const delimiters = getDelimiters(delimiter);
        let values = splitValueByDelimiter(value, delimiters);
        const trailingValue = values.pop() || "";
        values = values
          .map((value) => value.trim())
          .filter((value) => value !== "");
        const eventWithValues = Object.assign(event, { values });
        if (values.length && addValueOnChangeProp(eventWithValues)) {
          // We need to prevent the default behavior here in case the tag input
          // component is combined with another component that also listens to
          // the change event and updates the store value, such as Combobox. In
          // this case, the tag input logic should take precedence even if this
          // event handler is called first.
          event.preventDefault();
          // A setValues callback can clear the input while adding a tag.
          const inputValue = store.getState().value;
          for (const tagValue of values) {
            store.addValue(tagValue);
          }
          if (
            trailingValue === inputValue &&
            trailingValue === store.getState().value
          ) {
            return;
          }
          // Restore the draft from before the delimiter. If there was no draft
          // or it's still in the input, restore the full insertion.
          const undoValue =
            !prevValue || trailingValue === prevValue ? inputValue : prevValue;
          // Group the reset with typing the next tag. A duplicate doesn't add
          // an undo entry that would otherwise separate the two tags.
          undoGroup.current = null;
          void UndoManager.execute(() => {
            store.setValue(trailingValue);
            return () => store.setValue(undoValue);
          }, getUndoGroup());
        }
      }
    });

    const onKeyDownProp = props.onKeyDown;
    const removeOnBackspaceProp = useBooleanEvent(removeOnBackspace);

    const onKeyDown = useEvent((event: KeyboardEvent<HTMLType>) => {
      onKeyDownProp?.(event);
      if (event.defaultPrevented) return;
      if (event.key === "Backspace" && removeOnBackspaceProp(event)) {
        const { start, end } = getTextboxSelection(event.currentTarget);
        const isLeadingCaret = start === end && start === 0;
        if (!isLeadingCaret) return;
        store.setValues((values) => {
          if (!values.length) return values;
          return values.slice(0, -1);
        });
      }
    });

    props = {
      value,
      ...props,
      ref: useMergeRefs(store.setInputElement, props.ref),
      onPaste,
      onChange,
      onKeyDown,
    };

    props = useCompositeItem<TagName>({ store, tabbable, ...props });

    return props;
  },
);

/**
 * Renders an input element as a sibling of the
 * [`TagList`](https://ariakit.com/reference/tag-list) component. This component
 * lets users input tag values that are added to the store when the input value
 * changes or when the user pastes text into the input element, based on the
 * [`delimiter`](https://ariakit.com/reference/tag-input#delimiter) prop.
 *
 * This component can be combined with a
 * [`Combobox`](https://ariakit.com/reference/combobox) component using the
 * [`render`](https://ariakit.com/reference/tag-input#render) prop to create a
 * tag input with suggestions.
 * @see https://ariakit.com/components/tag
 * @example
 * ```jsx {16}
 * <TagProvider>
 *   <TagLabel>Invitees</TagLabel>
 *   <TagControl>
 *     <TagList style={{ display: "contents" }}>
 *       <TagValues>
 *         {(values) =>
 *           values.map((value) => (
 *             <Tag key={value} value={value}>
 *               {value}
 *               <TagRemove />
 *             </Tag>
 *           ))
 *         }
 *       </TagValues>
 *     </TagList>
 *     <TagInput />
 *   </TagControl>
 * </TagProvider>
 * ```
 */
export const TagInput = forwardRef(function TagInput(props: TagInputProps) {
  const htmlProps = useTagInput(props);
  return createElement(TagName, htmlProps);
});

export interface TagInputOptions<
  T extends ElementType = TagName,
> extends CompositeItemOptions<T> {
  /**
   * Object returned by the
   * [`useTagStore`](https://ariakit.com/reference/use-tag-store) hook. If not
   * provided, the closest
   * [`TagProvider`](https://ariakit.com/reference/tag-provider) component's
   * context will be used.
   */
  store?: TagStore;
  /**
   * The string or pattern employed to break the input value into multiple tags.
   * This could be a string, a regular expression, an array of strings and
   * regular expressions, or `null` to prevent splitting on input.
   *
   * When an array is given, the input value is split by the first matching
   * delimiter. All other delimiters are disregarded for the same input event.
   * For example, if the delimiters are `["\n", ","]` and the user pastes text
   * containing commas and newlines, the text will be split solely by newlines.
   * The commas will be preserved in the tag values. If you want to split by
   * both commas and newlines, you should use a regular expression that matches
   * both characters (e.g., `/[\n,]/`).
   * @default ["\n", ";", ",", /\s/]
   */
  delimiter?: string | RegExp | null | (string | RegExp)[];
  /**
   * Determines if tag values should be added to the store when the input value
   * is pasted. The values are extracted from the clipboard text and
   * automatically processed with the
   * [`delimiter`](https://ariakit.com/reference/tag-input#delimiter) prop.
   *
   * This can be either a boolean or a callback that receives an event with an
   * extra `values` property and should return a boolean.
   * @default true
   */
  addValueOnPaste?: BooleanOrCallback<
    EventWithValues<ClipboardEvent<HTMLElement>>
  >;
  /**
   * Determines if the tag value should be added to the store when the input
   * value changes. The tag value is automatically processed with the
   * [`delimiter`](https://ariakit.com/reference/tag-input#delimiter) prop.
   *
   * This can be either a boolean or a callback that receives an event with an
   * extra `values` property and should return a boolean.
   * @default true
   */
  addValueOnChange?: BooleanOrCallback<
    EventWithValues<ChangeEvent<HTMLElement>>
  >;
  /**
   * Whether the tag [`value`](https://ariakit.com/reference/tag-provider#value)
   * state should be updated when the input value changes. This is useful if you
   * want to customize how the store
   * [`value`](https://ariakit.com/reference/tag-provider#value) is updated
   * based on the input element's value.
   * @default true
   */
  setValueOnChange?: BooleanOrCallback<ChangeEvent<HTMLElement>>;
  /**
   * Determines whether the last tag value should be removed from the store when
   * the `Backspace` key is pressed and the cursor is at the start of the input
   * value.
   * @default true
   */
  removeOnBackspace?: BooleanOrCallback<KeyboardEvent<HTMLElement>>;
  /**
   * @default true
   */
  tabbable?: CompositeItemOptions<T>["tabbable"];
}

export type TagInputProps<T extends ElementType = TagName> = Props<
  T,
  TagInputOptions<T>
>;
