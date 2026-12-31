import {
  Combobox,
  ComboboxItem,
  ComboboxList,
  createComboboxStore,
} from "@ariakit/solid";
import * as RadixSelect from "@radix-ui/react-select";
import { Portal } from "@solidjs/web";
import { matchSorter } from "match-sorter";
import { createElement, forwardRef } from "react";
import type { HTMLAttributes } from "react";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import {
  createEffect,
  createMemo,
  createSignal,
  For,
  onCleanup,
  onSettled,
  Show,
} from "solid-js";
import { CheckIcon, ChevronUpDownIcon, SearchIcon } from "./icons.solid.tsx";
import { languages } from "./languages.ts";

// Radix handles keydown on the React root, before Solid's delegated listeners.
// Leave navigation to the combobox and keep Radix's Tab trap.
const SelectContent = forwardRef<
  HTMLDivElement,
  HTMLAttributes<HTMLDivElement>
>(function SelectContent({ onKeyDown, ...props }, ref) {
  return createElement("div", {
    ...props,
    ref,
    onKeyDown(event) {
      if (event.key === "Tab") {
        onKeyDown?.(event);
      }
    },
  });
});

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [value, setValue] = createSignal("");
  const [search, setSearch] = createSignal("");
  const [content, setContent] = createSignal<HTMLDivElement | null>(null, {
    ownedWrite: true,
  });
  const [icon, setIcon] = createSignal<HTMLSpanElement | null>(null, {
    ownedWrite: true,
  });
  const selected = () =>
    languages.find((language) => language.value === value());

  const matches = createMemo(() => {
    if (!search()) {
      return languages;
    }

    const result = matchSorter(languages, search(), {
      keys: ["label", "value"],
    });
    const current = selected();
    if (current && !result.includes(current)) {
      result.push(current);
    }

    return result;
  });

  const combobox = createComboboxStore({
    get open() {
      return open();
    },
    setOpen,
    resetValueOnHide: true,
    compositeElementInFocusOrder: false,
    setInputValue: setSearch,
  });

  // Radix Select is React-only. Let Radix manage the trigger, focus scope,
  // dismissal and positioning. Solid owns the search field and options.
  const attachContent = (node: HTMLDivElement | null) => {
    setContent(node);
  };

  const attachIcon = (node: HTMLSpanElement | null) => {
    setIcon(node);
  };

  let host!: HTMLDivElement;
  let root: ReturnType<typeof createRoot> | undefined;
  onCleanup(() => root?.unmount());

  let resizing = false;
  let resetTimer = 0;

  // Keep the popup open when the mobile keyboard resizes the viewport.
  const onResize = () => {
    resizing = true;
    window.clearTimeout(resetTimer);
    resetTimer = window.setTimeout(() => {
      resizing = false;
    }, 0);
  };

  onSettled(() => {
    window.addEventListener("resize", onResize, true);

    return () => {
      window.removeEventListener("resize", onResize, true);
      window.clearTimeout(resetTimer);
    };
  });

  createEffect(
    () => [open(), value(), selected()?.label] as const,
    ([open, value, label]) => {
      root ??= createRoot(host);
      const target = root;
      flushSync(() =>
        target.render(
          createElement(
            RadixSelect.Root,
            {
              value,
              open,
              onValueChange: setValue,
              onOpenChange: (next) => {
                if (!next && resizing) return;
                setOpen(next);
              },
            },
            createElement(
              RadixSelect.Trigger,
              {
                "aria-label": "Language",
                className:
                  "inline-flex h-10 items-center justify-center gap-1 rounded bg-white px-4 text-black shadow scheme-light hover:bg-violet-100 sm:h-9 sm:text-[15px]",
              },
              createElement(
                RadixSelect.Value,
                { placeholder: "Select a language" },
                label,
              ),
              createElement(
                RadixSelect.Icon,
                { className: "[translate:4px_0]" },
                createElement("span", {
                  ref: attachIcon,
                }),
              ),
            ),
            open &&
              createElement(RadixSelect.Content, {
                asChild: true,
                children: createElement(SelectContent),
                role: "dialog",
                "aria-label": "Languages",
                position: "popper",
                className:
                  "z-50 max-h-[min(var(--radix-select-content-available-height),336px)] overflow-hidden rounded-lg bg-white shadow-lg-dark scheme-light",
                sideOffset: 4,
                alignOffset: -16,
                ref: attachContent,
                onFocus: (event) => {
                  if (event.target === event.currentTarget) {
                    combobox.getState().inputElement?.focus();
                  }
                },
              }),
          ),
        ),
      );
    },
  );

  // Match Radix's initial option focus while keeping DOM focus in the field.
  createEffect(content, (node) => {
    if (!node) return;

    queueMicrotask(() => {
      if (!node.isConnected) return;
      combobox.getState().inputElement?.focus();
      combobox.move(value() || languages[0].value);
    });
  });

  return (
    <>
      <div
        ref={(element) => {
          host = element;
        }}
        style={{ display: "contents" }}
      />
      <Show when={icon()} keyed>
        {(node) => (
          <Portal mount={node}>
            <ChevronUpDownIcon />
          </Portal>
        )}
      </Show>
      <Show when={content()} keyed>
        {(node) => (
          <Portal mount={node}>
            <div class="relative flex items-center p-1 pb-0">
              <div class="pointer-events-none absolute left-2.5 text-black/60">
                <SearchIcon />
              </div>
              <Combobox
                store={combobox}
                autoSelect
                autoFocus
                placeholder="Search languages"
                class="h-10 appearance-none rounded bg-black/5 pr-2 pl-7 text-black outline-none placeholder:text-black/60 sm:h-9 sm:text-[15px]"
              />
            </div>
            <ComboboxList
              store={combobox}
              class="overflow-y-auto p-1"
              style={{
                "max-height":
                  "calc(min(var(--radix-select-content-available-height), 336px) - 44px)",
              }}
            >
              <For each={matches()}>
                {(language) => (
                  <ComboboxItem
                    id={language.value}
                    class="relative flex h-10 cursor-default scroll-my-1 items-center rounded px-7 text-black outline-none data-active-item:bg-violet-200 sm:h-9 sm:text-[15px]"
                    aria-selected={
                      value() === language.value ? "true" : "false"
                    }
                    focusOnHover
                    blurOnHoverEnd={false}
                    hideOnClick
                    onClick={() => setValue(language.value)}
                  >
                    {language.label}
                    {value() === language.value && (
                      <span class="absolute left-1.5">
                        <CheckIcon />
                      </span>
                    )}
                  </ComboboxItem>
                )}
              </For>
            </ComboboxList>
          </Portal>
        )}
      </Show>
    </>
  );
}
