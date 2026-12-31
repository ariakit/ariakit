import * as Ariakit from "@ariakit/solid";

export default function Example() {
  return (
    <Ariakit.CompositeProvider>
      <Ariakit.Composite aria-label="Two-dimensional grid with menus">
        <Ariakit.CompositeRow>
          <Ariakit.CompositeItem>Button A1</Ariakit.CompositeItem>
          <Ariakit.MenuProvider>
            <Ariakit.CompositeItem<typeof Ariakit.MenuButton<"button">>
              render={(props) => <Ariakit.MenuButton {...props} />}
            >
              Menu A2
            </Ariakit.CompositeItem>
            <Ariakit.Menu>
              <Ariakit.MenuItem>Item A</Ariakit.MenuItem>
            </Ariakit.Menu>
          </Ariakit.MenuProvider>
          <Ariakit.CompositeItem>Button A3</Ariakit.CompositeItem>
        </Ariakit.CompositeRow>
        <Ariakit.CompositeRow>
          <Ariakit.CompositeItem>Button B1</Ariakit.CompositeItem>
          <Ariakit.MenuProvider>
            <Ariakit.CompositeItem<typeof Ariakit.MenuButton<"button">>
              render={(props) => <Ariakit.MenuButton {...props} />}
            >
              Menu B2
            </Ariakit.CompositeItem>
            <Ariakit.Menu>
              <Ariakit.MenuItem>Item B</Ariakit.MenuItem>
            </Ariakit.Menu>
          </Ariakit.MenuProvider>
          <Ariakit.CompositeItem>Button B3</Ariakit.CompositeItem>
        </Ariakit.CompositeRow>
      </Ariakit.Composite>
    </Ariakit.CompositeProvider>
  );
}
