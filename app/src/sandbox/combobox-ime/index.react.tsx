import * as Ariakit from "@ariakit/react";
import { useDeferredValue, useEffect, useState } from "react";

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

function FilteredCombobox() {
  const [value, setValue] = useState("");
  // React renders the new items in a later task than the typed text.
  const deferredValue = useDeferredValue(value);
  const items = fruits.filter((fruit) => matches(fruit, deferredValue));

  return (
    <Ariakit.ComboboxProvider value={value} setValue={setValue}>
      <Ariakit.ComboboxLabel>Filtered fruit</Ariakit.ComboboxLabel>
      <Ariakit.Combobox autoSelect placeholder="과일을 검색하세요" />
      <Ariakit.ComboboxPopover gutter={4} sameWidth>
        {items.map((fruit) => (
          <Ariakit.ComboboxItem key={fruit} value={fruit} />
        ))}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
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
      <Ariakit.Combobox placeholder="과일을 검색하세요" />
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
      <FilteredCombobox />
      <HighlightedMatchCombobox />
    </>
  );
}
