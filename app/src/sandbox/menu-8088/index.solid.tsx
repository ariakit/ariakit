import * as Ariakit from "@ariakit/solid";

const labels = ["Formatting", "Quick format"];

export default function Example() {
  // Keeps the trigger elements, for example to focus or measure them later.
  const triggers = [] as Array<HTMLButtonElement | null>;
  const menu = Ariakit.createMenuStore();
  // Give each trigger a new ref callback when the menu opens.
  const open = Ariakit.useStoreState(menu, "open");
  return (
    <div style={{ display: "grid", gap: "16px", "justify-items": "start" }}>
      {/* Keeps the buttons far apart so the menu position shows its anchor. */}
      <div style={{ display: "flex", gap: "160px" }}>
        {labels.map((label, index) => (
          <Ariakit.MenuButton
            store={menu}
            {...{
              get ref() {
                open();
                return (element: HTMLButtonElement | null) => {
                  triggers[index] = element;
                };
              },
            }}
          >
            {label}
          </Ariakit.MenuButton>
        ))}
      </div>
      <Ariakit.Menu store={menu} gutter={8}>
        <Ariakit.MenuItem>Bold</Ariakit.MenuItem>
        <Ariakit.MenuItem>Italic</Ariakit.MenuItem>
      </Ariakit.Menu>
      <p>Menu: {open() ? "open" : "closed"}</p>
    </div>
  );
}
