import * as Ariakit from "@ariakit/react";
import type { KeyboardEvent } from "react";
import { useEffect, useState } from "react";

const fruits = ["사과", "바나나", "체리", "레몬", "오렌지"];
const highlightedFruits = ["사과", "바나나", "수박", "체리"];

// Hangul initial consonants in Unicode order, so "ㅅ" can match "사과".
const initials = "ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ";

// Precomposed Hangul syllables start at U+AC00, and each initial consonant
// covers 588 of them (21 vowels times 28 final consonants).
const firstSyllable = 0xac00;
const syllablesPerInitial = 588;

function getInitial(text: string) {
  const code = text.charCodeAt(0) - firstSyllable;
  if (code < 0) return text.charAt(0);
  if (code >= initials.length * syllablesPerInitial) return text.charAt(0);
  return initials.charAt(Math.floor(code / syllablesPerInitial));
}

function matches(text: string, value: string) {
  if (text.includes(value)) return true;
  return value.length === 1 && getInitial(text) === value;
}

function AutoSelectCombobox() {
  const [keyword, setKeyword] = useState("");

  return (
    <>
      <p>
        Current keyword: <output>{keyword || "(empty)"}</output>
      </p>
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
        <Ariakit.Combobox
          autoSelect
          placeholder="과일을 검색하세요"
          value={keyword}
          onChange={(event) => setKeyword(event.target.value)}
        />
        <Ariakit.ComboboxPopover gutter={4} sameWidth>
          {fruits.map((fruit) => (
            <Ariakit.ComboboxItem key={fruit} value={fruit} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </>
  );
}

// TODO: Remove this workaround after
// https://github.com/ariakit/ariakit/issues/8741 is fixed.
function isComposing(event: KeyboardEvent) {
  return event.nativeEvent.isComposing || event.keyCode === 229;
}

function HighlightedMatchCombobox() {
  const combobox = Ariakit.useComboboxStore();
  const value = Ariakit.useStoreState(combobox, "value");
  const items = Ariakit.useStoreState(combobox, "renderedItems");

  // Highlights the first matching item while the user types, without moving DOM
  // focus.
  useEffect(() => {
    if (!value) return;
    const match = items.find((item) =>
      matches(item.element?.textContent ?? "", value),
    );
    if (!match) return;
    combobox.setActiveId(match.id);
  }, [combobox, value, items]);

  return (
    <Ariakit.ComboboxProvider store={combobox}>
      <Ariakit.ComboboxLabel>Highlighted fruit</Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        placeholder="과일을 검색하세요"
        // TODO: Remove these workarounds after
        // https://github.com/ariakit/ariakit/issues/8741 is fixed. With no
        // active item, Composite queues an item focus that waits for one, and
        // the app may activate an item during an IME composition.
        onFocus={(event) => {
          if (combobox.getState().activeId != null) return;
          event.preventDefault();
        }}
        // Keeps composing keystrokes away from the keyboard event proxy, which
        // focuses the active item before it dispatches them again.
        onKeyDownCapture={(event) => {
          if (!isComposing(event)) return;
          event.stopPropagation();
        }}
        onKeyUpCapture={(event) => {
          if (!isComposing(event)) return;
          event.stopPropagation();
        }}
      />
      <Ariakit.ComboboxPopover gutter={4} sameWidth>
        {highlightedFruits.map((fruit) => (
          <Ariakit.ComboboxItem key={fruit} value={fruit} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <AutoSelectCombobox />
      <HighlightedMatchCombobox />
    </>
  );
}
