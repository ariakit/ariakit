import * as Ariakit from "@ariakit/solid";
import { button } from "@ariakit/ui/styles/button";
import { input } from "@ariakit/ui/styles/input";
import { separator } from "@ariakit/ui/styles/separator";
import { createSignal, createUniqueId } from "solid-js";
import { styles } from "../styles.solid.ts";

const alignments = ["Align Left", "Align Center", "Align Right"] as const;

function BasicToolbar() {
  return (
    <Ariakit.Toolbar aria-label="Basic formatting">
      <Ariakit.ToolbarItem>Undo</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem disabled>Redo</Ariakit.ToolbarItem>
      <Ariakit.ToolbarSeparator />
      <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
    </Ariakit.Toolbar>
  );
}

function DisabledActiveItemToolbar() {
  const disabledId = createUniqueId();

  return (
    <>
      <button type="button">Before disabled active item</button>
      <Ariakit.ToolbarProvider defaultActiveId={disabledId}>
        <Ariakit.Toolbar aria-label="Disabled active item">
          <Ariakit.ToolbarItem id={disabledId} disabled>
            Bold
          </Ariakit.ToolbarItem>
          <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>
          <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
        </Ariakit.Toolbar>
      </Ariakit.ToolbarProvider>
      <button type="button">After disabled active item</button>
    </>
  );
}

function StaleActiveItemToolbar() {
  const [showItalic, setShowItalic] = createSignal(true);

  return (
    <>
      <button type="button">Before stale active item</button>
      <Ariakit.Toolbar aria-label="Stale active item">
        <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
        {showItalic() && <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>}
        <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
      </Ariakit.Toolbar>
      <button type="button" onClick={() => setShowItalic((show) => !show)}>
        Toggle italic
      </button>
    </>
  );
}

function SelectToolbar() {
  const [value, setValue] = createSignal("Align Left");

  return (
    <Ariakit.Toolbar aria-label="Selectable text formatting">
      <Ariakit.ToolbarItem>Bold</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Italic</Ariakit.ToolbarItem>
      <Ariakit.ToolbarItem>Underline</Ariakit.ToolbarItem>
      <Ariakit.ToolbarSeparator />
      <Ariakit.ComboboxProvider
        selectedValue={value()}
        setSelectedValue={setValue}
      >
        <Ariakit.ComboboxSelect
          aria-label="Text alignment"
          render={(props) => (
            <Ariakit.ToolbarItem
              {...props}
              disabled={props.disabled === "" || props.disabled}
            />
          )}
        >
          {value()}
          <Ariakit.ComboboxSelectArrow />
        </Ariakit.ComboboxSelect>
        <Ariakit.ComboboxPopover gutter={4} class="flex flex-col p-1">
          {alignments.map((alignment) => (
            <Ariakit.ComboboxItem value={alignment} class="p-2" />
          ))}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </Ariakit.Toolbar>
  );
}

function SearchToolbar() {
  const toolbar = Ariakit.createToolbarStore();
  const [orientation, setOrientation] = createSignal<
    "horizontal" | "vertical" | "both"
  >("horizontal");

  return (
    <Ariakit.ToolbarProvider store={toolbar} orientation={orientation()}>
      <div class="flex gap-2">
        {(["horizontal", "vertical", "both"] as const).map((value) => (
          <Ariakit.Button
            {...styles(button)}
            aria-pressed={orientation() === value ? "true" : "false"}
            onClick={() => setOrientation(value)}
          >
            {value}
          </Ariakit.Button>
        ))}
      </div>
      <Ariakit.Toolbar
        aria-label="Find and replace"
        class={
          orientation() === "vertical" ? "grid gap-2" : "flex flex-wrap gap-2"
        }
      >
        <Ariakit.ToolbarContainer role="group" aria-label="Search">
          <input aria-label="Find" {...styles(input)} />
        </Ariakit.ToolbarContainer>
        <Ariakit.ToolbarSeparator
          aria-label="Search options"
          {...styles(separator)}
        />
        <Ariakit.ToolbarItem {...styles(button)}>Find next</Ariakit.ToolbarItem>
        <Ariakit.ToolbarItem disabled {...styles(button)}>
          Replace all
        </Ariakit.ToolbarItem>
        <Ariakit.ToolbarSeparator
          aria-label="Replacement"
          orientation="horizontal"
          {...styles(separator)}
        />
        <Ariakit.ToolbarInput aria-label="Replace with" {...styles(input)} />
      </Ariakit.Toolbar>
    </Ariakit.ToolbarProvider>
  );
}

export default function Example() {
  return (
    <main>
      <section>
        <h2>Basic navigation</h2>
        <BasicToolbar />
      </section>
      <section>
        <h2>Disabled active item</h2>
        <DisabledActiveItemToolbar />
      </section>
      <section>
        <h2>Stale active item</h2>
        <StaleActiveItemToolbar />
      </section>
      <section>
        <h2>Select composition</h2>
        <SelectToolbar />
      </section>
      <section class="grid gap-2">
        <h2>Search layout</h2>
        <SearchToolbar />
      </section>
    </main>
  );
}
