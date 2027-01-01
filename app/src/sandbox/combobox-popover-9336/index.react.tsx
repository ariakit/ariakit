import * as ak from "@ariakit/react";
import {
  comboboxField,
  comboboxInput,
  comboboxItem,
  comboboxLabel,
  comboboxPopover,
  comboboxSelect,
} from "@ariakit/ui/styles/combobox";

const toppings = ["Basil", "Mushrooms", "Olives", "Onions"];
const sides = ["Coleslaw", "Fries", "Garlic bread", "Salad"];

interface FileEntry {
  name: string;
  level: number;
}

const files: FileEntry[] = [
  { name: "src", level: 1 },
  { name: "app.tsx", level: 2 },
  { name: "main.tsx", level: 2 },
  { name: "readme.md", level: 1 },
];

function renderValue(value: string | readonly string[]) {
  if (typeof value === "string") return value;
  return value.join(", ");
}

function ToppingsSelect() {
  return (
    <ak.ComboboxProvider defaultSelectedValue={["Basil", "Olives"]}>
      <div {...comboboxField.jsx()}>
        <ak.ComboboxSelectLabel {...comboboxLabel.jsx()}>
          Toppings
        </ak.ComboboxSelectLabel>
        <ak.ComboboxSelect {...comboboxSelect.jsx()}>
          <ak.ComboboxSelectedValue>{renderValue}</ak.ComboboxSelectedValue>
          <ak.ComboboxSelectArrow />
        </ak.ComboboxSelect>
      </div>
      <ak.ComboboxPopover
        portal
        // TODO: Remove when the issue is fixed.
        // https://github.com/ariakit/ariakit/issues/9336
        role="listbox"
        gutter={4}
        {...comboboxPopover.jsx()}
      >
        {toppings.map((topping) => (
          <ak.ComboboxItem
            key={topping}
            value={topping}
            {...comboboxItem.jsx()}
          />
        ))}
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

// The popover gets a new element each time that it opens.
function SidesCombobox() {
  return (
    <ak.ComboboxProvider defaultSelectedValue={["Fries"]}>
      <div {...comboboxField.jsx()}>
        <ak.ComboboxLabel {...comboboxLabel.jsx()}>Sides</ak.ComboboxLabel>
        <ak.Combobox placeholder="e.g., Fries" {...comboboxInput.jsx()} />
      </div>
      <ak.ComboboxPopover
        modal
        // TODO: Remove when the issue is fixed.
        // https://github.com/ariakit/ariakit/issues/9336
        role="listbox"
        unmountOnHide
        gutter={4}
        {...comboboxPopover.jsx()}
      >
        {sides.map((side) => (
          <ak.ComboboxItem key={side} value={side} {...comboboxItem.jsx()} />
        ))}
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

// The role comes only from the rendered element, so the popover has to read it
// from there.
function FilesSelect() {
  return (
    <ak.ComboboxProvider defaultSelectedValue={["app.tsx"]}>
      <div {...comboboxField.jsx()}>
        <ak.ComboboxSelectLabel {...comboboxLabel.jsx()}>
          Files
        </ak.ComboboxSelectLabel>
        <ak.ComboboxSelect {...comboboxSelect.jsx()}>
          <ak.ComboboxSelectedValue>{renderValue}</ak.ComboboxSelectedValue>
          <ak.ComboboxSelectArrow />
        </ak.ComboboxSelect>
      </div>
      <ak.ComboboxPopover
        portal
        // TODO: Remove when the issue is fixed.
        // https://github.com/ariakit/ariakit/issues/9336
        role="tree"
        gutter={4}
        render={<div role="tree" />}
        {...comboboxPopover.jsx()}
      >
        {files.map((file) => (
          <ak.ComboboxItem
            key={file.name}
            value={file.name}
            aria-level={file.level}
            {...comboboxItem.jsx()}
          />
        ))}
      </ak.ComboboxPopover>
    </ak.ComboboxProvider>
  );
}

export default function Example() {
  return (
    <div className="grid w-60 gap-4">
      <ToppingsSelect />
      <SidesCombobox />
      <FilesSelect />
    </div>
  );
}
