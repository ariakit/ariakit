import * as Ariakit from "@ariakit/solid";
import {
  For,
  onSettled,
  createMemo,
  createSignal,
  createUniqueId,
  untrack,
} from "solid-js";

const allFilters = [
  {
    label: "Status",
    values: ["Draft", "Published", "Archived"],
  },
  {
    label: "Language",
    values: ["English", "French", "German"],
  },
  {
    label: "Author",
    values: ["John Doe", "Jane Doe"],
  },
] as const;

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

interface FilterSelectProps {
  label: string;
  onChange: (value: string) => void;
  onRemove: () => void;
  value?: string;
  values: readonly string[];
}

function FilterSelect(props: FilterSelectProps) {
  const labelId = createUniqueId();
  const defaultValue = untrack(() => props.value);
  let hasValue = !!defaultValue;
  let wrapperRef: HTMLDivElement | null = null;

  const select = Ariakit.createComboboxStore({
    defaultSelectedValue: defaultValue ?? "",
    defaultOpen: !defaultValue,
    setSelectedValue(nextValue) {
      hasValue = !!nextValue;
      props.onChange(nextValue);
    },
  });

  const storeValue = Ariakit.useStoreState(select, "selectedValue");
  const selectedValue = createMemo(() => props.value || storeValue());

  onSettled(() => {
    const onPointerDown = (event: PointerEvent) => {
      if (!select.getState().open) return;
      if (hasValue) return;

      const wrapper = wrapperRef;
      if (!wrapper) return;
      if (!(event.target instanceof Node)) return;
      if (wrapper.contains(event.target)) return;

      const popover = select.getState().popoverElement;
      if (popover?.contains(event.target)) return;
      props.onRemove();
    };

    document.addEventListener("pointerdown", onPointerDown, true);

    return () => {
      document.removeEventListener("pointerdown", onPointerDown, true);
    };
  });

  return (
    <div
      ref={(node) => {
        wrapperRef = node;
      }}
      class="flex items-center"
      onKeyDown={(event) => {
        if (event.key !== "Tab") return;
        window.setTimeout(() => {
          if (!hasValue) {
            props.onRemove();
          }
        });
      }}
    >
      <Ariakit.ComboboxSelect
        store={select}
        aria-labelledby={labelId}
        class="rounded-l border px-3 py-2"
      >
        <span id={labelId} aria-hidden="true">
          {props.label}:{" "}
        </span>
        {selectedValue() || "Choose one"}
      </Ariakit.ComboboxSelect>
      <Ariakit.ComboboxPopover
        store={select}
        aria-labelledby={labelId}
        gutter={4}
        class="max-h-48 overflow-auto rounded border bg-white p-1"
      >
        <For each={props.values}>
          {(itemValue) => (
            <Ariakit.ComboboxItem
              value={itemValue}
              onClick={() => {
                hasValue = true;
                props.onChange(itemValue);
              }}
            >
              <Ariakit.ComboboxItemCheck />
              {itemValue}
            </Ariakit.ComboboxItem>
          )}
        </For>
      </Ariakit.ComboboxPopover>
      <Ariakit.Button
        class="rounded-r border px-3 py-2"
        aria-label={`Remove ${props.label} filter`}
        onClick={props.onRemove}
      >
        &times;
      </Ariakit.Button>
    </div>
  );
}

interface FiltersProps {
  mode: "checkbox" | "click";
}

function Filters({ mode }: FiltersProps) {
  const [filters, setFilters] = createSignal<
    Record<string, string | undefined>
  >({});
  const visibleFilters = createMemo(() => Object.keys(filters()));
  const menuValues = createMemo(() => ({ visibleFilters: visibleFilters() }));

  const updateVisibleFilters: Ariakit.MenuStoreProps["setValues"] = (
    values,
  ) => {
    const nextVisibleFilters = values.visibleFilters;
    if (!isStringArray(nextVisibleFilters)) return;
    setFilters((currentFilters) =>
      Object.fromEntries(
        nextVisibleFilters.map((label) => [label, currentFilters[label]]),
      ),
    );
  };

  return (
    <fieldset class="flex flex-wrap items-end gap-2">
      <legend>
        {mode === "checkbox" ? "Checkbox filters" : "Click filters"}
      </legend>
      <For each={visibleFilters()}>
        {(label) => {
          const filter = allFilters.find((item) => item.label === label);
          if (!filter) return null;

          return (
            <FilterSelect
              label={label}
              value={filters()[label]}
              values={filter.values}
              onChange={(value) => {
                setFilters((currentFilters) => ({
                  ...currentFilters,
                  [label]: value,
                }));
              }}
              onRemove={() => {
                setFilters((currentFilters) => {
                  const { [label]: _, ...remainingFilters } = currentFilters;
                  return remainingFilters;
                });
              }}
            />
          );
        }}
      </For>
      <Ariakit.MenuProvider
        values={mode === "checkbox" ? menuValues() : undefined}
        setValues={mode === "checkbox" ? updateVisibleFilters : undefined}
      >
        <Ariakit.MenuButton class="rounded border px-3 py-2">
          Filters ({visibleFilters().length})
          <Ariakit.MenuButtonArrow />
        </Ariakit.MenuButton>
        <Ariakit.Menu gutter={4} class="rounded border bg-white p-1">
          {allFilters.map((filter) =>
            mode === "checkbox" ? (
              <Ariakit.MenuItemCheckbox
                name="visibleFilters"
                value={filter.label}
              >
                <Ariakit.MenuItemCheck />
                {filter.label}
              </Ariakit.MenuItemCheckbox>
            ) : (
              <Ariakit.MenuItem
                onClick={() => {
                  setFilters((currentFilters) => ({
                    ...currentFilters,
                    [filter.label]: currentFilters[filter.label],
                  }));
                }}
              >
                {filter.label}
              </Ariakit.MenuItem>
            ),
          )}
          <Ariakit.MenuSeparator />
          <Ariakit.MenuItem onClick={() => setFilters({})}>
            Clear all
          </Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
    </fieldset>
  );
}

export default function Example() {
  return (
    <main class="grid gap-8">
      <Filters mode="checkbox" />
      <Filters mode="click" />
    </main>
  );
}
