import * as ak from "@ariakit/solid";
import { tab, tabList } from "@ariakit/ui/styles/tabs";
import { createSignal } from "solid-js";
import { styles } from "../styles.solid.ts";

export default function Example() {
  const [enabled, setEnabled] = createSignal(false);

  return (
    <div class="grid gap-2">
      <label>
        <input
          type="checkbox"
          checked={enabled()}
          onChange={(event) => setEnabled(event.currentTarget.checked)}
        />
        Enable editing
      </label>
      <ak.TabProvider>
        <ak.TabList {...styles(tabList)} aria-label="Document">
          <ak.Tab {...styles(tab)} disabled={!enabled()}>
            Edit
          </ak.Tab>
          <ak.Tab {...styles(tab)}>Preview</ak.Tab>
          <ak.Tab
            {...styles(tab)}
            onClick={(event) => {
              if (!enabled()) {
                event.preventDefault();
              }
            }}
          >
            Publish
          </ak.Tab>
        </ak.TabList>
        <ak.TabPanel unmountOnHide>
          <textarea aria-label="Draft" />
        </ak.TabPanel>
        <ak.TabPanel aria-label="Document preview">Preview text</ak.TabPanel>
        <ak.TabPanel>Publish document</ak.TabPanel>
      </ak.TabProvider>
    </div>
  );
}
