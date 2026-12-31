import * as Ariakit from "@ariakit/solid";
import { onSettled, createSignal } from "solid-js";

// The app manages the initial focus itself (autoFocusOnShow is disabled on the
// popover below): the recommended option focuses itself as soon as it mounts,
// before the browser paints, so there's no focus flicker. With virtualFocus,
// focusing an option is expected to redirect DOM focus to the listbox and mark
// the option as active. The explicit tabindex makes the option focusable on its
// very first render, which is required for the mount-time focus() call to work.
//
// The combobox-select-open-page-scroll sandbox has the same self-focusing
// option and does reproduce a page jump from it.
function RecommendedSelectItem(props: Ariakit.ComboboxItemProps) {
  let ref: HTMLDivElement | null = null;

  onSettled(() => {
    ref?.focus();
  });

  return (
    <Ariakit.ComboboxItem
      {...props}
      ref={(node) => {
        ref = node;
      }}
      tabindex={-1}
    />
  );
}

// The app also focuses the search field on open. It's rendered after the
// options, so its mount focus runs after the recommended option's and wins.
// Focus must stay here: the pending redirect from the option to the listbox
// must be discarded once the option loses focus.
function AutoFocusSearchInput() {
  let ref: HTMLInputElement | null = null;

  onSettled(() => {
    ref?.focus();
  });

  return (
    <Ariakit.ComboboxInput
      ref={(node) => {
        ref = node;
      }}
      type="text"
      aria-label="Search fruits"
    />
  );
}

export default function Example() {
  const [showSearch, setShowSearch] = createSignal(false);

  return (
    <>
      <label>
        <input
          type="checkbox"
          checked={showSearch()}
          onChange={(event) => setShowSearch(event.currentTarget.checked)}
        />
        Show search
      </label>
      {/* Nothing is selected by default: a stored selection resolves into the
      active item when the popover opens, masking the mount-time focus. */}
      <Ariakit.ComboboxProvider defaultSelectedValue="">
        <Ariakit.ComboboxSelectLabel>
          Favorite fruit
        </Ariakit.ComboboxSelectLabel>
        <Ariakit.ComboboxSelect />
        <Ariakit.ComboboxPopover
          gutter={4}
          sameWidth
          unmountOnHide
          autoFocusOnShow={false}
        >
          <Ariakit.ComboboxItem value="Apple" />
          <RecommendedSelectItem value="Banana" />
          <Ariakit.ComboboxItem value="Grape" />
          <Ariakit.ComboboxItem value="Orange" />
          {showSearch() && <AutoFocusSearchInput />}
        </Ariakit.ComboboxPopover>
      </Ariakit.ComboboxProvider>
    </>
  );
}
