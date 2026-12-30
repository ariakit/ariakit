import * as Ariakit from "@ariakit/react";

const rows = Array.from({ length: 80 }, (_, index) => index);

function RowMenu({ index }: { index: number }) {
  return (
    <Ariakit.MenuProvider>
      <Ariakit.MenuButton>Row {index} actions</Ariakit.MenuButton>
      <Ariakit.Menu gutter={4}>
        <Ariakit.MenuItem>Edit</Ariakit.MenuItem>
        <Ariakit.MenuItem>Duplicate</Ariakit.MenuItem>
        <Ariakit.MenuItem>Delete</Ariakit.MenuItem>
      </Ariakit.Menu>
    </Ariakit.MenuProvider>
  );
}

// An `alwaysVisible` menu is shown even while its store is closed, so its items
// must still register. The list below mirrors the store's registered items.
function AlwaysVisibleMenu() {
  const menu = Ariakit.useMenuStore();
  const items = Ariakit.useStoreState(menu, "items");
  return (
    <>
      <Ariakit.MenuProvider store={menu}>
        <Ariakit.MenuButton>Always visible actions</Ariakit.MenuButton>
        <Ariakit.Menu alwaysVisible>
          <Ariakit.MenuItem>Save</Ariakit.MenuItem>
          <Ariakit.MenuItem>Open</Ariakit.MenuItem>
          <Ariakit.MenuItem>Close</Ariakit.MenuItem>
        </Ariakit.Menu>
      </Ariakit.MenuProvider>
      <ul aria-label="Registered items">
        {items.map((item) => (
          <li key={item.id}>{item.id}</li>
        ))}
      </ul>
    </>
  );
}

interface CountedMenuProps extends Ariakit.MenuProps {
  label: string;
}

// Shows how many items the menu registered, because the items of a hidden menu
// must not register.
function CountedMenu({ label, ...props }: CountedMenuProps) {
  const menu = Ariakit.useMenuStore();
  const items = Ariakit.useStoreState(menu, "items");
  return (
    <Ariakit.MenuProvider store={menu}>
      <Ariakit.MenuButton>{label}</Ariakit.MenuButton>
      <Ariakit.Menu {...props}>
        <Ariakit.MenuItem>Rename</Ariakit.MenuItem>
        <Ariakit.MenuItem>Move</Ariakit.MenuItem>
      </Ariakit.Menu>
      <output aria-label={`${label} items`}>{items.length}</output>
    </Ariakit.MenuProvider>
  );
}

export default function Example() {
  return (
    <div>
      {rows.map((index) => (
        <RowMenu key={index} index={index} />
      ))}
      <AlwaysVisibleMenu />
      <CountedMenu label="Closed menu" />
      <CountedMenu label="Shown menu" hidden={false} />
      <CountedMenu label="Hidden menu" hidden />
    </div>
  );
}
