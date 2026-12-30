import * as Ariakit from "@ariakit/solid";
import "./style.css";

const pageItems = Array.from(
  { length: 5000 },
  (_, index) => `Element ${index + 1}`,
);

const items = Array.from({ length: 200 }, (_, index) => `Item ${index + 1}`);

export default function Example() {
  return (
    <div class="root">
      <Ariakit.MenuProvider>
        <Ariakit.MenuButton class="button">
          Actions
          <Ariakit.MenuButtonArrow />
        </Ariakit.MenuButton>
        <Ariakit.Menu
          aria-label="Actions"
          class="popover"
          gutter={4}
          unmountOnHide
        >
          {items.map((item) => (
            <Ariakit.MenuItem class="popover-item">{item}</Ariakit.MenuItem>
          ))}
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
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
