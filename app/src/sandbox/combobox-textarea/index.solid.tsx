import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import {
  createDeferred,
  createEffect,
  createMemo,
  createRenderEffect,
  createSignal,
  For,
} from "solid-js";
import { getList, getValue } from "./list.ts";
import {
  getAnchorRect,
  getSearchValue,
  getTrigger,
  getTriggerOffset,
  replaceValue,
} from "./utils.ts";

export default function Example() {
  let ref: HTMLTextAreaElement | undefined;
  const [value, setValue] = createSignal("");
  const [trigger, setTrigger] = createSignal<string | null>(null);
  const [caretOffset, setCaretOffset] = createSignal<number | null>(null);

  const combobox = Ariakit.createComboboxStore();

  const searchValue = Ariakit.useStoreState(combobox, "value");
  const deferredSearchValue = createDeferred(searchValue);

  const matches = createMemo(() => {
    return matchSorter(getList(trigger()), deferredSearchValue(), {
      baseSort: (a, b) => (a.index < b.index ? -1 : 1),
    }).slice(0, 10);
  });

  const hasMatches = createMemo(() => !!matches().length);
  createRenderEffect(hasMatches, (show) => combobox.setOpen(show));

  createRenderEffect(caretOffset, (offset) => {
    if (offset != null) {
      ref?.setSelectionRange(offset, offset);
    }
  });

  // Reposition after editing the text preceding the caret.
  createEffect(value, () => {
    combobox.render();
  });

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      combobox.hide();
    }
  };

  const onInput = (
    event: InputEvent & { currentTarget: HTMLTextAreaElement },
  ) => {
    const trigger = getTrigger(event.currentTarget);
    const searchValue = getSearchValue(event.currentTarget);

    // If there's a trigger character, we'll show the combobox popover. This can
    // be true both when the trigger character has just been typed and when
    // content has been deleted (e.g., with backspace) and the character right
    // before the caret is the trigger.
    if (trigger) {
      setTrigger(trigger);
      combobox.show();
    }
    // There will be no trigger and no search value if the trigger character has
    // just been deleted.
    else if (!searchValue) {
      setTrigger(null);
      combobox.hide();
    }

    setValue(event.currentTarget.value);
    combobox.setValue(searchValue);
  };

  const onItemClick = (value: string) => () => {
    const textarea = ref;
    if (!textarea) return;

    const offset = getTriggerOffset(textarea);
    const displayValue = getValue(value, trigger());
    if (!displayValue) return;

    setTrigger(null);
    setValue(replaceValue(offset, searchValue(), displayValue));
    const nextCaretOffset = offset + displayValue.length + 1;
    setCaretOffset(nextCaretOffset);
  };

  return (
    <div class="flex flex-col gap-2 p-4">
      <label class="flex w-auto flex-col gap-2 p-0 indent-2">
        Comment
        <Ariakit.Combobox<"textarea">
          store={combobox}
          autoSelect
          value={value()}
          // We'll overwrite how the combobox popover is shown, so we disable
          // the default behaviors.
          showOnClick={false}
          showOnChange={false}
          showOnKeyPress={false}
          // To the combobox state, we'll only set the value after the trigger
          // character (the search value), so we disable the default behavior.
          setValueOnChange={false}
          class="h-auto w-[320px] p-2 sm:w-[380px]"
          ref={(element) => {
            ref = element;
          }}
          rows={5}
          placeholder="Type @, # or :"
          onScroll={() => combobox.render()}
          onPointerDown={() => combobox.hide()}
          onInput={onInput}
          onKeyDown={onKeyDown}
          render={(props) => <textarea {...props} />}
        />
      </label>
      <Ariakit.ComboboxPopover
        store={combobox}
        hidden={!hasMatches()}
        unmountOnHide
        fitViewport
        getAnchorRect={() => {
          const textarea = ref;
          if (!textarea) return null;
          return getAnchorRect(textarea);
        }}
        class="max-h-[min(var(--popover-available-height,186px),186px)] min-w-[180px] max-w-[280px] rounded-md p-1"
      >
        <For each={matches()}>
          {(value) => (
            <Ariakit.ComboboxItem
              value={value}
              focusOnHover
              onClick={onItemClick(value)}
              class="scroll-m-1 py-1 [&>span]:truncate"
            >
              <span>{value}</span>
            </Ariakit.ComboboxItem>
          )}
        </For>
      </Ariakit.ComboboxPopover>
    </div>
  );
}
