import * as Ariakit from "@ariakit/solid";
import { createSignal, For } from "solid-js";
import "./style.css";

const initialProjects = ["Alpha", "Beta", "Charlie", "Delta"];
const refreshedProjects = ["Alpha", "Beta", "Delta", "Charlie"];

export default function Example() {
  const [search, setSearch] = createSignal("");
  const [projects, setProjects] = createSignal(initialProjects);
  const [selected, setSelected] = createSignal("");
  const results = () =>
    projects().filter((project) =>
      project.toLowerCase().includes(search().toLowerCase()),
    );
  return (
    <div class="flex flex-col gap-4">
      <button
        type="button"
        // Keep the input focused to simulate a background response.
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setProjects(refreshedProjects)}
      >
        Refresh results
      </button>
      <Ariakit.ComboboxProvider
        inputValue={search()}
        setInputValue={setSearch}
        defaultSelectedValue=""
        setSelectedValue={setSelected}
      >
        <Ariakit.ComboboxLabel>Project</Ariakit.ComboboxLabel>
        <Ariakit.Combobox placeholder="Choose a project" />
        <Ariakit.ComboboxPopover
          aria-label="Projects"
          hideOnInteractOutside={false}
          gutter={8}
          class="popover"
        >
          <For each={results()}>
            {(project) => (
              <Ariakit.ComboboxItem value={project} class="combobox-item" />
            )}
          </For>
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
      <p>
        Selected project: <output>{selected() || "None"}</output>
      </p>
    </div>
  );
}
