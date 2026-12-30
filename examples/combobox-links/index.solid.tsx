import * as Ariakit from "@ariakit/solid";
import { matchSorter } from "match-sorter";
import { createMemo, createSignal, For } from "solid-js";
import { NewWindow } from "./icons.solid.tsx";
import "./style.css";

const links = [
  {
    href: "https://bsky.app/profile/ariakit.com",
    children: "Bluesky",
    target: "_blank",
  },
  {
    href: "https://www.facebook.com/ariakitjs",
    children: "Facebook",
    target: "_blank",
  },
  {
    href: "https://www.instagram.com/ariakitjs",
    children: "Instagram",
    target: "_blank",
  },
  {
    href: "https://discord.gg/WyHvnXsvMs",
    children: "Discord",
    target: "_blank",
  },
  { href: "https://ariakit.com", children: "Ariakit.com" },
];

export default function Example() {
  const [open, setOpen] = createSignal(false);
  const [searchValue, setSearchValue] = createSignal("");

  const matches = createMemo(() => {
    return matchSorter(links, searchValue(), {
      keys: ["children"],
      baseSort: (a, b) => (a.index < b.index ? -1 : 1),
    });
  });

  return (
    <Ariakit.ComboboxProvider
      open={open()}
      setOpen={setOpen}
      setValue={setSearchValue}
    >
      <Ariakit.ComboboxLabel class="label">Links</Ariakit.ComboboxLabel>
      <Ariakit.Combobox
        placeholder="e.g., Bluesky"
        class="combobox"
        autoSelect
      />
      <Ariakit.ComboboxPopover
        gutter={4}
        sameWidth
        unmountOnHide
        class="popover"
      >
        {matches().length ? (
          <For each={matches()}>
            {({ children, ...props }) => (
              <Ariakit.ComboboxItem<"a">
                focusOnHover
                hideOnClick
                class="combobox-item"
                render={(itemProps) => <a {...itemProps} {...props} />}
              >
                {children}
                {props.target === "_blank" && (
                  <NewWindow class="combobox-item-icon" />
                )}
              </Ariakit.ComboboxItem>
            )}
          </For>
        ) : (
          <div class="no-results">No results found</div>
        )}
      </Ariakit.ComboboxPopover>
    </Ariakit.ComboboxProvider>
  );
}
