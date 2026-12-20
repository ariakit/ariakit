import * as ak from "@ariakit/react";
import {
  CheckboxField,
  CheckboxGroup,
  CheckboxList,
} from "@ariakit/ui/components/checkbox.ariakit.react";
import { useId, useState } from "react";

const items = [
  { value: "contacts", label: "Contacts" },
  { value: "messages", label: "Messages" },
  { value: "files", label: "Files" },
  { value: "events", label: "Calendar events" },
];

const allValues = items.map((item) => item.value);

export default function Example() {
  const id = useId();
  const [selected, setSelected] = useState(["messages"]);
  const allChecked = selected.length === items.length;
  const getItemId = (value: string) => `${id}-${value}`;
  return (
    <CheckboxGroup label="Data to export">
      <CheckboxList>
        {/* aria-controls lists the child checkboxes. Activating a mixed parent
            checks them all. */}
        <CheckboxField
          checked={allChecked ? true : selected.length ? "mixed" : false}
          aria-controls={allValues.map(getItemId).join(" ")}
          onChange={() => setSelected(allChecked ? [] : allValues)}
        >
          All data
        </CheckboxField>
        {/* Match the parent field's box and gap in em to keep child checkboxes
            aligned with "All data" as the font size changes. */}
        <ak.CheckboxProvider value={selected} setValue={setSelected}>
          {items.map((item) => (
            <CheckboxField
              key={item.value}
              id={getItemId(item.value)}
              name="data"
              value={item.value}
              className="ms-[1.4375em]"
            >
              {item.label}
            </CheckboxField>
          ))}
        </ak.CheckboxProvider>
      </CheckboxList>
    </CheckboxGroup>
  );
}
