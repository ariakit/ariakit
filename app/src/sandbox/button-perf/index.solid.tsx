import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { checkbox } from "@ariakit/ui/styles/checkbox";
import type { JSX } from "@solidjs/web";
import { createSignal } from "solid-js";

const files = Array.from({ length: 300 }, (_, index) => `File ${index + 1}`);

// Resolve the styles once so the benchmark measures the Ariakit components.
// Keep style objects like React's. A string rewrites cssText on every change.
type StyleProps = { class: string; style: JSX.CSSProperties };
const buttonProps = button.htmlObj() as StyleProps;
const checkboxProps = checkbox.htmlObj() as StyleProps;

export default function Example() {
  const [selected, setSelected] = createSignal<string[]>([]);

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
    <div class="flex flex-col gap-2 p-4">
      <label class="flex items-center gap-2">
        <Ariakit.Checkbox
          {...checkboxProps}
          id="select-all"
          checked={selected().length === files.length}
          onChange={toggleAll}
        />
        Select all files
      </label>
      <output aria-label="Selected files">{selected().length}</output>
      <ul class="flex flex-col gap-2">
        {files.map((file) => (
          <li class="flex items-center gap-2">
            <label class="flex items-center gap-2">
              <Ariakit.Checkbox
                {...checkboxProps}
                checked={selected().includes(file)}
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
