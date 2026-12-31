import * as Ariakit from "@ariakit/solid";
import "./style.css";

const pageItems = Array.from(
  { length: 5000 },
  (_, index) => `Element ${index + 1}`,
);

const filters = Array.from({ length: 12 }, (_, index) => `Filter ${index + 1}`);

interface FilterMenuProps {
  label: string;
}

function FilterMenu({ label }: FilterMenuProps) {
  return (
    // No hover delay, so the perf tests measure the submenu work and not the
    // timers that precede it.
    <Ariakit.MenuProvider timeout={0}>
      <Ariakit.MenuItem
        class="popover-item"
        render={(props) => <Ariakit.MenuButton<"div"> {...props} />}
      >
        {label}
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuItem>
      <Ariakit.Menu class="popover" gutter={8} portal unmountOnHide>
        <Ariakit.MenuItem class="popover-item">Is set</Ariakit.MenuItem>
        <Ariakit.MenuItem class="popover-item">Is not set</Ariakit.MenuItem>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

interface FiltersMenuProps {
  label: string;
  modal: boolean;
}

function FiltersMenu({ label, modal }: FiltersMenuProps) {
  return (
    <Ariakit.MenuProvider>
      <Ariakit.MenuButton class="button">
        {label}
        <Ariakit.MenuButtonArrow />
      </Ariakit.MenuButton>
      <Ariakit.Menu
        class="popover"
        gutter={4}
        modal={modal}
        portal
        unmountOnHide
      >
        {filters.map((filter) => (
          <FilterMenu label={filter} />
        ))}
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

// https://github.com/ariakit/ariakit/issues/7697
export default function Example() {
  return (
    <div class="root">
      <div class="buttons">
        <FiltersMenu label="Modal filters" modal />
        <FiltersMenu label="Nonmodal filters" modal={false} />
      </div>
      <div class="grid">
        {pageItems.map((item) => (
          <button class="card" type="button">
            {item}
          </button>
        ))}
      </div>
    </div>
  );
}
