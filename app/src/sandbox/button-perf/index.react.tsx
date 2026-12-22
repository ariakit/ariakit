import * as Ariakit from "@ariakit/react";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import { useState } from "react";

const files = Array.from({ length: 300 }, (_, index) => `File ${index + 1}`);

// Resolve the styles once so the benchmark measures the Ariakit components.
const buttonProps = button.jsx();
const checkboxProps = checkbox.jsx();

export default function Example() {
  const [selected, setSelected] = useState<string[]>([]);

  const toggleAll = () => {
    setSelected((selected) => (selected.length === files.length ? [] : files));
  };

  const toggle = (file: string) => {
    setSelected((selected) =>
      selected.includes(file)
        ? selected.filter((item) => item !== file)
        : [...selected, file],
    );
  };

  return (
    <div className="flex flex-col gap-2 p-4">
      <label className="flex items-center gap-2">
        <Ariakit.Checkbox
          {...checkboxProps}
          id="select-all"
          checked={selected.length === files.length}
          onChange={toggleAll}
        />
        Select all files
      </label>
      <output aria-label="Selected files">{selected.length}</output>
      <ul className="flex flex-col gap-2">
        {files.map((file) => (
          <li key={file} className="flex items-center gap-2">
            <label className="flex items-center gap-2">
              <Ariakit.Checkbox
                {...checkboxProps}
                checked={selected.includes(file)}
                onChange={() => toggle(file)}
              />
              {file}
            </label>
            <Ariakit.Button {...buttonProps} aria-label={`Rename ${file}`}>
              Rename
            </Ariakit.Button>
            <Ariakit.Button {...buttonProps} aria-label={`Delete ${file}`}>
              Delete
            </Ariakit.Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
