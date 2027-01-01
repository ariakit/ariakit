import * as Ariakit from "@ariakit/react";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxList,
} from "@ariakit/ui/styles/combobox";
import { useState } from "react";

function FruitCombobox() {
  const [counter, setCounter] = useState(0);
  const [searchValue, setSearchValue] = useState("");

  function handleFocus() {
    setCounter((currentValue) => currentValue + 1);
  }

  return (
    <Ariakit.ComboboxProvider setValue={(newValue) => setSearchValue(newValue)}>
      Number of onFocus calls: {counter}
      <Ariakit.ComboboxLabel className="label">
        Your favorite fruit
      </Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        autoSelect
        onFocus={handleFocus}
        placeholder="e.g., Apple"
        className="combobox"
      />
      <Ariakit.ComboboxPopover gutter={4} sameWidth className="popover">
        {matchText(searchValue, "Apple") ? (
          <Ariakit.ComboboxItem className="combobox-item" value="Apple">
            🍎 Apple
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue, "Grape") ? (
          <Ariakit.ComboboxItem className="combobox-item" value="Apple">
            🍇 Grape
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue, "Orange") ? (
          <Ariakit.ComboboxItem className="combobox-item" value="Apple">
            🍊 Orange
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue, "Strawberry") ? (
          <Ariakit.ComboboxItem className="combobox-item" value="Apple">
            🍓 Strawberry
          </Ariakit.ComboboxItem>
        ) : null}
        {matchText(searchValue, "Watermelon") ? (
          <Ariakit.ComboboxItem className="combobox-item" value="Apple">
            🍉 Watermelon
          </Ariakit.ComboboxItem>
        ) : null}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}

const actions = ["New file", "Open folder", "Share link"];

// The list is always visible, so the input can get focus at any time after the
// items are ready.
function QuickActions() {
  const [lastAction, setLastAction] = useState("none");
  return (
    <Ariakit.ComboboxProvider open>
      <div {...comboboxField.jsx()}>
        <Ariakit.ComboboxLabel {...comboboxLabel.jsx()}>
          Quick actions
        </Ariakit.ComboboxLabel>
        <Ariakit.Combobox autoSelect="always" {...comboboxInput.jsx()} />
      </div>
      <Ariakit.ComboboxList {...comboboxList.jsx()}>
        {actions.map((action) => (
          <Ariakit.ComboboxItem
            key={action}
            focusOnHover
            onClick={() => setLastAction(action)}
            {...comboboxItem.jsx()}
          >
            {action}
          </Ariakit.ComboboxItem>
        ))}
      </Ariakit.ComboboxList>
      <p>Last action: {lastAction}</p>
    </Ariakit.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <>
      <FruitCombobox />
      <QuickActions />
    </>
  );
}

function matchText(searchText: string, itemText: string) {
  return itemText.toLowerCase().includes(searchText.toLowerCase());
}
