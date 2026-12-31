import * as Ariakit from "@ariakit/solid";
import { createEffect, createSignal } from "solid-js";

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
  if (code < 0) {
    return text.charAt(0);
  }
  if (code >= initials.length * syllablesPerInitial) {
    return text.charAt(0);
  }

  return initials.charAt(Math.floor(code / syllablesPerInitial));
}

function matches(text: string, value: string) {
  if (text.includes(value)) return true;
  return value.length === 1 && getInitial(text) === value;
}

function AutoSelectCombobox() {
  const [keyword, setKeyword] = createSignal("");

  return (
    <>
      <p>
        Current keyword: <output>{keyword() || "(empty)"}</output>
      </p>
      <Ariakit.ComboboxProvider>
        <Ariakit.ComboboxLabel>Fruit</Ariakit.ComboboxLabel>
        <Ariakit.Combobox
          autoSelect
          placeholder="과일을 검색하세요"
          value={keyword()}
          onInput={(event) => setKeyword(event.currentTarget.value)}
        />
        <Ariakit.ComboboxPopover gutter={4} sameWidth>
          {fruits.map((fruit) => (
            <Ariakit.ComboboxItem value={fruit} />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </>
  );
}

function HighlightedMatchCombobox() {
  const combobox = Ariakit.createComboboxStore({ defaultSelectedValue: "" });
  const value = Ariakit.useStoreState(combobox, "value");
  const items = Ariakit.useStoreState(combobox, "renderedItems");

  // Highlights the first matching item while the user types, without moving DOM
  // focus.
  createEffect(
    () => [value(), items()] as const,
    ([keyword, items]) => {
      if (!keyword) return;
      const match = items.find((item) =>
        matches(item.element?.textContent ?? "", keyword),
      );
      if (match) {
        combobox.setActiveId(match.id);
      }
    },
  );

  return (
    <Ariakit.ComboboxProvider store={combobox}>
      <Ariakit.ComboboxLabel>Highlighted fruit</Ariakit.ComboboxLabel>
      <Ariakit.Combobox placeholder="과일을 검색하세요" />
      <Ariakit.ComboboxPopover gutter={4} sameWidth>
        {highlightedFruits.map((fruit) => (
          <Ariakit.ComboboxItem value={fruit} />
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
