import {
  callEvent,
  createInstance,
  createMergedRef,
} from "@ariakit/solid-utils";
import type { Options, Props } from "@ariakit/solid-utils";
import { getDocument, getTextboxSelection, isTextField } from "@ariakit/utils";
import type { JSX, ValidComponent } from "@solidjs/web";
import {
  createRenderEffect,
  createSignal,
  onSettled,
  merge,
  omit,
} from "solid-js";
import type { CompositeStore } from "./composite-store.ts";
import { callFocusEvent, selectTextField } from "./utils.ts";

const TagName = "input";
type TagName = typeof TagName;
type HTMLType = HTMLElementTagNameMap[TagName];

function getValueLength(element: HTMLElement) {
  if (isTextField(element)) {
    return element.value.length;
  } else if (element.isContentEditable) {
    const range = getDocument(element).createRange();
    range.selectNodeContents(element);
    return range.toString().length;
  }

  return 0;
}

/** @deprecated Use useCompositeItem instead. */
export function useCompositeInput<T extends ValidComponent = TagName>(
  props?: CompositeInputProps<T>,
): Props<T>;
export function useCompositeInput(props: CompositeInputProps = {}) {
  if (process.env.NODE_ENV !== "production") {
    onSettled(() => {
      console.warn(
        "CompositeInput is deprecated. Render an input with CompositeItem instead.",
      );
    });
  }

  const onKeyDownCapture = (event: KeyboardEvent) => {
    callEvent(
      props.onKeyDownCapture,
      event as Parameters<JSX.EventHandler<HTMLType, KeyboardEvent>>[0],
    );
    if (event.defaultPrevented) return;

    const element = event.currentTarget as HTMLType;
    if (!element.isContentEditable && !isTextField(element)) return;

    const selection = getTextboxSelection(element);

    const { orientation } = props.store?.getState() || {};
    const isHorizontal = orientation !== "vertical";
    const isVertical = orientation !== "horizontal";

    const isLeft = isHorizontal && event.key === "ArrowLeft";
    const isRight = isHorizontal && event.key === "ArrowRight";
    const isUp = isVertical && event.key === "ArrowUp";
    const isDown = isVertical && event.key === "ArrowDown";

    if (isRight || isDown) {
      if (selection.end !== getValueLength(element)) {
        event.stopPropagation();
      }
    } else if (isLeft || isUp) {
      if (selection.start !== 0) {
        event.stopPropagation();
      }
    }
  };

  const onFocusIn: JSX.FocusEventHandler<HTMLType, FocusEvent> = (event) => {
    callEvent(props.onFocusIn, event);
    if (!callFocusEvent(props.onFocus, event)) {
      selectTextField(event.currentTarget);
    }
  };

  const [element, setElement] = createSignal<HTMLType>();
  const ref = createMergedRef(props, setElement);

  createRenderEffect(element, (node) => {
    if (!node) return;
    node.addEventListener("keydown", onKeyDownCapture, true);
    return () => node.removeEventListener("keydown", onKeyDownCapture, true);
  });

  return merge(omit(props, "store", "onKeyDownCapture", "onFocus"), {
    get ref() {
      return ref();
    },
    onFocusIn,
  });
}

/** @deprecated Render an input with CompositeItem instead. */
export function CompositeInput<T extends ValidComponent = TagName>(
  props: CompositeInputProps<T>,
) {
  return createInstance(
    TagName,
    useCompositeInput(props as CompositeInputProps),
  );
}

export interface CompositeInputOptions<
  T extends ValidComponent = TagName,
> extends Options<T> {
  store?: CompositeStore;
  onKeyDownCapture?: JSX.EventHandlerUnion<HTMLType, KeyboardEvent>;
}

export type CompositeInputProps<T extends ValidComponent = TagName> = Props<
  T,
  CompositeInputOptions<T>
>;
